/* NFT.curriculum — Lộ trình học phân tích tài chính (v3.7.0)
 * 4 cấp độ · 9 học phần · 44 bài (v3.12.0 thêm quản trị rủi ro tín dụng – lãi suất – tỷ giá, tái cấu trúc – M&A, đòn bẩy và EBIT – EPS, kế hoạch tài chính; v3.9.0 thêm ký quỹ/bán khống, UPCoM–OTC, lý thuyết Dow và mô hình giá; v3.10.0 thêm cơ cấu vốn – cổ tức, khởi nghiệp, quỹ – ETF, phân bổ tài sản, tài chính hành vi, phái sinh). Mỗi bài: mục tiêu, nội dung, công thức, ví dụ tính bằng Calculation Engine
 * (truy vết từng bước), lỗi thường gặp, bài thực hành trên chính trang web, câu hỏi kiểm tra và tài liệu gốc.
 * Nguyên tắc chính xác:
 *  - Mọi đáp án dạng số do Calculation Engine tính (hàm `num`), không gõ tay → không lệch với công cụ.
 *  - Ví dụ dùng dữ liệu DEMO được ghi rõ là DEMO.
 *  - Quy định thị trường Việt Nam ghi kèm văn bản gốc và lời nhắc kiểm tra bản hiện hành.
 *  - Tài liệu tham khảo chỉ gồm sách/chuẩn mực/văn bản có thật; không trích dẫn số trang.
 */
(function (G) {
  'use strict';
  const NFT = (G.NFT = G.NFT || {});
  const E = () => NFT.engine;
  const DMT = () => NFT.demo && NFT.demo.companies && NFT.demo.companies.DMT;
  const lastTwo = (co) => [co.periods[co.periods.length - 1], co.periods[co.periods.length - 2]];

  const LEVELS = [
    { id: 1, name: 'Cấp 1 — Nền tảng', aim: 'Nắm toán tài chính, cách thị trường Việt Nam vận hành và đọc được 3 báo cáo tài chính.' },
    { id: 2, name: 'Cấp 2 — Phân tích doanh nghiệp', aim: 'Đánh giá sức khỏe tài chính bằng chỉ số, đặt doanh nghiệp trong bối cảnh vĩ mô và ngành.' },
    { id: 3, name: 'Cấp 3 — Định giá', aim: 'Ước tính giá trị nội tại bằng DCF, FCFE/DDM, bội số; trình bày bằng kịch bản và biên an toàn.' },
    { id: 4, name: 'Cấp 4 — Danh mục, kỹ thuật & tư vấn', aim: 'Quản lý danh mục và quỹ, đo hiệu quả, định giá trái phiếu và phái sinh, dùng phân tích kỹ thuật có kỷ luật, hiểu tâm lý nhà đầu tư và tư vấn đúng chuẩn mực.' },
  ];
  const MODULES = [
    { id: 'm1', lv: 1, name: 'HP1. Toán tài chính & thị trường' },
    { id: 'm2', lv: 1, name: 'HP2. Đọc báo cáo tài chính' },
    { id: 'm3', lv: 2, name: 'HP3. Phân tích chỉ số tài chính' },
    { id: 'm4', lv: 2, name: 'HP4. Vĩ mô, ngành & doanh nghiệp' },
    { id: 'm5', lv: 3, name: 'HP5. Định giá doanh nghiệp' },
    { id: 'm6', lv: 4, name: 'HP6. Phân tích kỹ thuật có kỷ luật' },
    { id: 'm7', lv: 4, name: 'HP7. Danh mục & trái phiếu' },
    { id: 'm8', lv: 4, name: 'HP8. Tư vấn, hành vi & nghề nghiệp' },
    { id: 'm9', lv: 4, name: 'HP9. Công cụ phái sinh' },
  ];

  // Tài liệu gốc — sách, chuẩn mực, văn bản pháp luật có thật.
  const REFS = {
    cfa: ['CFA Institute — CFA Program Curriculum (Level I–III)', 'Giáo trình chuẩn quốc tế cho nghề phân tích đầu tư; bao quát toàn bộ lộ trình này.', 'https://www.cfainstitute.org'],
    cfaEthics: ['CFA Institute — Code of Ethics and Standards of Professional Conduct; Standards of Practice Handbook', 'Bộ chuẩn mực đạo đức nghề phân tích/quản lý đầu tư.', 'https://www.cfainstitute.org'],
    damodaran: ['Aswath Damodaran — Investment Valuation (Wiley, 3rd ed. 2012)', 'Định giá DCF, FCFE, DDM, bội số; số liệu ERP/beta ngành cập nhật hằng năm trên trang của tác giả.', 'https://pages.stern.nyu.edu/~adamodar/'],
    mckinsey: ['Koller, Goedhart, Wessels (McKinsey & Company) — Valuation: Measuring and Managing the Value of Companies (Wiley, 7th ed. 2020)', 'ROIC, tăng trưởng và tạo giá trị; mô hình DCF doanh nghiệp.', null],
    graham: ['Benjamin Graham & David Dodd — Security Analysis (1934; 6th ed. 2008)', 'Nền móng của phân tích chứng khoán và khái niệm biên an toàn.', null],
    intelligent: ['Benjamin Graham — The Intelligent Investor (bản sửa 2003, bình luận của Jason Zweig)', 'Tâm lý nhà đầu tư, "Mr. Market", biên an toàn.', null],
    penman: ['Stephen Penman — Financial Statement Analysis and Security Valuation (McGraw-Hill)', 'Phân tích BCTC gắn với định giá; chất lượng lợi nhuận.', null],
    palepu: ['Palepu, Healy (& Peek) — Business Analysis and Valuation: Using Financial Statements', 'Khung 4 bước: chiến lược → kế toán → tài chính → triển vọng.', null],
    porter: ['Michael E. Porter — Competitive Strategy (Free Press, 1980); "How Competitive Forces Shape Strategy" (HBR, 1979)', 'Mô hình 5 áp lực cạnh tranh.', null],
    bkm: ['Bodie, Kane, Marcus — Investments (McGraw-Hill)', 'Lợi suất – rủi ro, Markowitz, CAPM, đo lường hiệu quả danh mục.', null],
    fabozzi: ['Frank J. Fabozzi — Bond Markets, Analysis, and Strategies (Pearson)', 'Giá trái phiếu, YTM, duration, convexity.', null],
    murphy: ['John J. Murphy — Technical Analysis of the Financial Markets (NYIF, 1999)', 'Xu hướng, đường trung bình, chỉ báo động lượng.', null],
    wilder: ['J. Welles Wilder Jr. — New Concepts in Technical Trading Systems (1978)', 'Nguồn gốc RSI, ATR và phương pháp làm mượt Wilder.', null],
    markowitz: ['Harry Markowitz — "Portfolio Selection", Journal of Finance (1952)', 'Lý thuyết danh mục hiện đại: đa dạng hóa qua hiệp phương sai.', null],
    sharpe: ['William F. Sharpe — "Capital Asset Prices…", Journal of Finance (1964); "Mutual Fund Performance", Journal of Business (1966)', 'CAPM và hệ số Sharpe.', null],
    hamada: ['Robert S. Hamada — "The Effect of the Firm’s Capital Structure on the Systematic Risk of Common Stocks", Journal of Finance (1972)', 'Công thức bỏ/tái đòn bẩy beta.', null],
    brinson: ['Brinson, Hood, Beebower — "Determinants of Portfolio Performance", Financial Analysts Journal (1986)', 'Phân tích đóng góp: phân bổ, lựa chọn, tương tác.', null],
    clock: ['Merrill Lynch — "The Investment Clock" (2004)', 'Mô hình 4 pha tăng trưởng – lạm phát và tài sản tương ứng.', null],
    backtest: ['Bailey, Borwein, López de Prado, Zhu — "Pseudo-Mathematics and Financial Charlatanism", Notices of the AMS (2014)', 'Rủi ro quá khớp (overfitting) khi kiểm định chiến lược.', null],
    tt200: ['Thông tư 200/2014/TT-BTC — Hướng dẫn chế độ kế toán doanh nghiệp', 'Mẫu B01-DN, B02-DN, B03-DN, B09-DN. Tổ chức tín dụng, công ty chứng khoán, bảo hiểm dùng chế độ kế toán riêng.', 'https://vbpl.vn'],
    vas: ['Hệ thống 26 Chuẩn mực kế toán Việt Nam (VAS) — Bộ Tài chính ban hành 2001–2005', 'Nền tảng ghi nhận, đo lường trên BCTC. Lộ trình IFRS: Quyết định 345/QĐ-BTC (2020).', 'https://vbpl.vn'],
    lck: ['Luật Chứng khoán số 54/2019/QH14; Nghị định 155/2020/NĐ-CP', 'Khung pháp lý thị trường chứng khoán, chào bán, công bố thông tin, chứng chỉ hành nghề.', 'https://vbpl.vn'],
    pit: ['Luật Thuế thu nhập cá nhân số 109/2025/QH15 (hiệu lực 01/7/2026), sửa đổi bởi Luật số 09/2026/QH16; Nghị định 253/2026/NĐ-CP hướng dẫn thi hành', 'Thuế chuyển nhượng chứng khoán 0,1% giá chuyển nhượng từng lần; thu nhập từ đầu tư vốn (cổ tức) 5%; miễn thuế chứng chỉ quỹ mở nắm giữ từ 2 năm.', 'https://vbpl.vn'],
    tt139: ['Thông tư 139/2025/TT-BTC sửa đổi Thông tư 57/2021/TT-BTC — Lộ trình sắp xếp thị trường giao dịch cổ phiếu', 'Chuyển toàn bộ cổ phiếu niêm yết từ HNX sang HOSE, hoàn tất chậm nhất 31/12/2026.', 'https://vbpl.vn'],
    tt96: ['Thông tư 96/2020/TT-BTC — Hướng dẫn công bố thông tin trên thị trường chứng khoán', 'Thời hạn công bố BCTC quý/bán niên/năm và thông tin bất thường.', 'https://vbpl.vn'],
    nd65: ['Nghị định 65/2022/NĐ-CP (sửa đổi Nghị định 153/2020) — Chào bán, giao dịch trái phiếu doanh nghiệp riêng lẻ', 'Điều kiện phát hành, nhà đầu tư chuyên nghiệp, công bố thông tin trái phiếu.', 'https://vbpl.vn'],
    tt120: ['Thông tư 120/2020/TT-BTC — Quy định giao dịch cổ phiếu niêm yết, đăng ký giao dịch và chứng chỉ quỹ, trái phiếu doanh nghiệp, chứng quyền có bảo đảm niêm yết trên hệ thống giao dịch chứng khoán', 'Nguyên tắc giao dịch, lô giao dịch, giao dịch ký quỹ, các trường hợp được bán chứng khoán.', null],
    qd87: ['Quyết định 87/QĐ-UBCK ngày 25/01/2017 — Quy chế hướng dẫn giao dịch ký quỹ chứng khoán', 'Tỷ lệ ký quỹ ban đầu tối thiểu 50%, tỷ lệ ký quỹ duy trì tối thiểu 30% (CTCK được quy định cao hơn); UBCKNN có thể điều chỉnh.', null],
    vasb: ['Hiệp hội Kinh doanh Chứng khoán Việt Nam (VASB) — Bộ quy tắc đạo đức nghề nghiệp ngành chứng khoán (Quyết định 09.20/QĐ-VPHHCK ngày 15/6/2020); Sổ tay, ấn bản đầu tiên 11/2020, NXB Hà Nội, ISBN 978-604-55-7611-3', '8 nguyên tắc đạo đức cho công ty và người hành nghề chứng khoán tại Việt Nam.', null],
    edwards: ['Robert D. Edwards, John Magee — Technical Analysis of Stock Trends (1948; các bản cập nhật sau)', 'Lý thuyết Dow, mô hình vai – đầu – vai, tam giác, hình chữ nhật; quy tắc đo mục tiêu giá.', null],
    owner: ['Tài liệu học tập do chủ dự án cung cấp (12/2026): bài giảng Phân tích cơ bản, Phân tích kỹ thuật, Thị trường OTC và giao dịch đặc biệt; Sổ tay đạo đức nghề nghiệp VASB', 'Dùng để đối chiếu và bổ sung nội dung bài học. Quy định trong bài giảng OTC dẫn văn bản 2007–2008: đã đối chiếu lại với quy định hiện hành ở bài này.', null],
    owner2: ['Tài liệu học tập do chủ dự án cung cấp, đợt 2 (12/2026): bài giảng Tài trợ khởi nghiệp, Tài chính doanh nghiệp (cơ cấu vốn, cổ tức), Quản trị gia sản (quỹ, ETF, phân bổ tài sản, đánh giá hiệu quả), Tài chính hành vi, Công cụ phái sinh, Thị trường chứng khoán, tài liệu đào tạo hệ thống KRX', 'Dùng để đối chiếu và bổ sung nội dung bài học; nội dung trên trang được viết lại, không sao chép bài giảng. Văn bản cũ được dẫn trong bài giảng (Thông tư 229/2012 về ETF, LIBOR) đã được đối chiếu với quy định, thực tế hiện hành.', null],
    hull: ['John C. Hull — Options, Futures, and Other Derivatives (Pearson)', 'Giáo trình chuẩn về kỳ hạn, tương lai, hoán đổi, quyền chọn; mô hình chi phí nắm giữ, ngang giá quyền chọn, phòng ngừa bằng HĐTL chỉ số.', null],
    nd158: ['Nghị định 158/2020/NĐ-CP — Chứng khoán phái sinh và thị trường chứng khoán phái sinh', 'Khung pháp lý cho HĐTL chỉ số, HĐTL trái phiếu Chính phủ; bù trừ, thanh toán qua VSDC.', 'https://vbpl.vn'],
    vn30f: ['Sở GDCK Hà Nội (HNX) và Tổng công ty Lưu ký và Bù trừ chứng khoán Việt Nam (VSDC) — Mẫu hợp đồng tương lai chỉ số VN30; thông báo tỷ lệ ký quỹ', 'Hệ số nhân 100.000 đồng/điểm, biên độ ±7%, thanh toán bằng tiền; tỷ lệ ký quỹ thay đổi theo thời kỳ.', 'https://www.hnx.vn'],
    krx: ['Sở GDCK TP.HCM (HOSE) — Hệ thống giao dịch mới KRX (vận hành từ 05/5/2025) và quy chế giao dịch kèm theo', 'Thay đổi thứ tự ưu tiên lệnh ATO/ATC, lệnh thị trường, sửa – hủy lệnh, room nhà đầu tư nước ngoài; mã HĐTL mới.', 'https://www.hsx.vn'],
    tt98: ['Thông tư 98/2020/TT-BTC — Hướng dẫn hoạt động và quản lý quỹ đầu tư chứng khoán (hiệu lực 01/01/2021), sửa đổi bởi Thông tư 136/2025/TT-BTC', 'Quỹ mở, quỹ đóng, quỹ ETF (lô CCQ tối thiểu 100.000), quỹ thành viên; định giá NAV. Thay thế Thông tư 229/2012/TT-BTC về quỹ ETF.', 'https://vbpl.vn'],
    nd88: ['Nghị định 88/2016/NĐ-CP — Chương trình hưu trí bổ sung tự nguyện', 'Quỹ hưu trí tự nguyện do doanh nghiệp quản lý quỹ vận hành; tài khoản hưu trí cá nhân.', 'https://vbpl.vn'],
    maginn: ['Maginn, Tuttle, Pinto, McLeavey (CFA Institute) — Managing Investment Portfolios: A Dynamic Process (Wiley, 3rd ed. 2007)', 'Quy trình quản lý danh mục, IPS, phân bổ tài sản chiến lược và chiến thuật, tái cân bằng, chiến lược trái phiếu.', null],
    mm: ['Modigliani & Miller — "The Cost of Capital, Corporation Finance and the Theory of Investment", American Economic Review (1958); "Corporate Income Taxes and the Cost of Capital: A Correction" (1963); Miller & Modigliani — "Dividend Policy, Growth, and the Valuation of Shares", Journal of Business (1961)', 'Cơ cấu vốn và cổ tức trong thị trường hoàn hảo; lá chắn thuế.', null],
    myers: ['Myers & Majluf — "Corporate Financing and Investment Decisions When Firms Have Information That Investors Do Not Have", Journal of Financial Economics (1984)', 'Lý thuyết trật tự phân hạng.', null],
    lintner: ['John Lintner — "Distribution of Incomes of Corporations Among Dividends, Retained Earnings, and Taxes", American Economic Review (1956)', 'Doanh nghiệp làm mượt cổ tức theo lợi nhuận dài hạn.', null],
    metrick: ['Andrew Metrick & Ayako Yasuda — Venture Capital and the Finance of Innovation (Wiley, 2nd ed. 2010)', 'Định giá pre-money/post-money, phương pháp VC, điều khoản cổ phần ưu đãi.', null],
    fama: ['Eugene F. Fama — "Efficient Capital Markets: A Review of Theory and Empirical Work", Journal of Finance (1970)', 'Ba dạng của giả thuyết thị trường hiệu quả.', null],
    kt79: ['Kahneman & Tversky — "Prospect Theory: An Analysis of Decision under Risk", Econometrica (1979); Tversky & Kahneman — "Advances in Prospect Theory", Journal of Risk and Uncertainty (1992); Daniel Kahneman — Thinking, Fast and Slow (2011)', 'Lý thuyết triển vọng, hệ số sợ lỗ λ ≈ 2,25; các lối tắt đại diện, sẵn có, neo.', null],
    odean: ['Terrance Odean — "Are Investors Reluctant to Realize Their Losses?", Journal of Finance (1998); Barber & Odean — "Trading Is Hazardous to Your Wealth", Journal of Finance (2000); Shefrin & Statman — "The Disposition to Sell Winners Too Early and Ride Losers Too Long", Journal of Finance (1985)', 'Hiệu ứng phân bổ (PGR, PLR) và giao dịch quá mức của nhà đầu tư cá nhân.', null],
    thaler: ['Richard Thaler — "Mental Accounting and Consumer Choice", Marketing Science (1985); Misbehaving (2015)', 'Kế toán tinh thần, hiệu ứng sở hữu, tự kiểm soát.', null],
    pompian: ['Michael M. Pompian — Behavioral Finance and Wealth Management (Wiley, 2nd ed. 2012)', 'Phân loại thiên lệch nhận thức và cảm xúc; cách điều chỉnh hay thích nghi khi tư vấn.', null],
    owner3: ['Tài liệu học tập do chủ dự án cung cấp, đợt 3 (12/2026): bài giảng Tài chính doanh nghiệp — cơ cấu vốn và chi phí vốn, chính sách cổ tức, quản trị rủi ro tài chính, lập kế hoạch tài chính, tái cấu trúc doanh nghiệp', 'Dùng để đối chiếu và bổ sung nội dung bài học; nội dung trên trang được viết lại, không sao chép bài giảng. Bài giảng dẫn Luật Phá sản 2014: đã đối chiếu với Luật Phục hồi, phá sản 2025.', null],
    brigham: ['Eugene F. Brigham & Michael C. Ehrhardt — Financial Management: Theory and Practice (Cengage)', 'Điểm hòa vốn, đòn bẩy kinh doanh – tài chính, phân tích EBIT – EPS, dự báo BCTC và nhu cầu vốn bổ sung (AFN), chính sách cổ tức thặng dư.', null],
    depamphilis: ['Donald M. DePamphilis — Mergers, Acquisitions, and Other Restructuring Activities (Academic Press)', 'Động cơ, hình thức, định giá và rủi ro của mua bán – sáp nhập; tách, chia doanh nghiệp; tái cấu trúc khi kiệt quệ tài chính.', null],
    ldn: ['Luật Doanh nghiệp số 59/2020/QH14, sửa đổi bởi Luật số 76/2025/QH15 (hiệu lực 01/7/2025)', 'Tổ chức lại doanh nghiệp: chia, tách, hợp nhất, sáp nhập (Điều 198–201), chuyển đổi loại hình; giải thể. Kiểm tra văn bản hợp nhất hiện hành.', 'https://vbpl.vn'],
    lphs: ['Luật Phục hồi, phá sản số 142/2025/QH15 (thông qua 11/12/2025, hiệu lực 01/3/2026)', 'Thay thế Luật Phá sản 2014 (51/2014/QH13); thêm thủ tục phục hồi doanh nghiệp mất khả năng thanh toán trước khi xem xét phá sản.', 'https://vbpl.vn'],
    tt02: ['Thông tư 02/2021/TT-NHNN — Hướng dẫn giao dịch ngoại tệ trên thị trường ngoại tệ của các tổ chức tín dụng được phép hoạt động ngoại hối (hiệu lực 17/5/2021, đã được sửa đổi)', 'Giao dịch giao ngay (thanh toán tối đa 2 ngày làm việc), kỳ hạn, hoán đổi, quyền chọn ngoại tệ giữa ngân hàng và doanh nghiệp.', 'https://vbpl.vn'],
    vas10: ['Chuẩn mực kế toán Việt Nam số 10 (VAS 10) — Ảnh hưởng của việc thay đổi tỷ giá hối đoái', 'Ghi nhận và đánh giá lại khoản mục tiền tệ có gốc ngoại tệ; chênh lệch tỷ giá vào doanh thu/chi phí tài chính.', 'https://vbpl.vn'],
    ssc: ['Ủy ban Chứng khoán Nhà nước (UBCKNN)', 'Văn bản pháp luật, cấp chứng chỉ hành nghề, cảnh báo.', 'https://www.ssc.gov.vn'],
    hose: ['Sở Giao dịch Chứng khoán TP.HCM (HOSE) / Hà Nội (HNX)', 'Quy chế giao dịch, biên độ, công bố thông tin của doanh nghiệp niêm yết.', 'https://www.hsx.vn'],
    sbv: ['Ngân hàng Nhà nước Việt Nam (SBV)', 'Lãi suất điều hành, tỷ giá trung tâm, tín dụng, cung tiền.', 'https://www.sbv.gov.vn'],
    gso: ['Cơ quan thống kê quốc gia (Tổng cục Thống kê, từ 2025 là Cục Thống kê – Bộ Tài chính)', 'GDP, CPI, IIP, xuất nhập khẩu, bán lẻ.', null],
  };

  /* Câu hỏi:
   *  - Trắc nghiệm: { q, o: [phương án], a: chỉ số đúng, why }
   *  - Tính toán:   { q, num: () => giá trị engine, unit: '%' | 'x' | '' | 'đồng' …, tol (sai số cho phép, cùng đơn vị hiển thị), why }
   *    unit '%': người học gõ theo phần trăm (12,68 nghĩa là 12,68%).
   */
  const L = [];
  const add = (o) => L.push(o);

  // ===================== HP1 =====================
  add({ id: 'l11', m: 'm1', t: 'Giá trị thời gian của tiền và lãi kép', min: 30,
    goals: ['Giải thích vì sao 1 đồng hôm nay có giá trị hơn 1 đồng tương lai', 'Tính FV, PV, khoản góp đều PMT', 'Phân biệt lãi suất danh nghĩa (APR) và lãi suất hiệu dụng (EAR)'],
    body: ['Tiền có chi phí cơ hội: số tiền hôm nay có thể đầu tư để sinh lời, và lạm phát làm giảm sức mua của tiền tương lai. Mọi phương pháp định giá ở Cấp 3 đều dựa trên việc <b>quy dòng tiền về cùng một thời điểm</b>.',
      '<b>Lãi kép</b>: tiền lãi được nhập vào vốn và tiếp tục sinh lãi. Kỳ hạn càng dài, chênh lệch giữa lãi kép và lãi đơn càng lớn.',
      '<b>Lãi suất danh nghĩa năm (APR)</b> là con số niêm yết; nếu ghép lãi m lần/năm thì lãi suất thực nhận cả năm là <b>EAR</b>. Khi so sánh hai sản phẩm có tần suất ghép lãi khác nhau, phải so sánh EAR.',
      'Quy ước của bộ máy tính toán: r và n phải cùng đơn vị kỳ (lãi tháng đi với số tháng); khoản góp PMT phát sinh cuối kỳ.'],
    f: [['FV = PV × (1 + r)ⁿ', 'Giá trị tương lai của một khoản tiền'], ['PV = FV / (1 + r)ⁿ', 'Chiết khấu về hiện tại'], ['PMT = r × [PV × (1+r)ⁿ + FV] / [(1+r)ⁿ − 1]', 'Khoản đều mỗi kỳ (trả nợ hoặc tích lũy)'], ['EAR = (1 + APR/m)^m − 1', 'Lãi suất hiệu dụng năm']],
    ex: { label: '100 triệu gửi 5 năm, lãi kép 8%/năm', run: () => E().tvm.fv(100, 0.08, 5) },
    ex2: { label: 'APR 12% ghép lãi hằng tháng', run: () => E().tvm.ear(0.12, 12) },
    mistakes: ['Dùng lãi suất năm với số kỳ là tháng (lệch đơn vị kỳ).', 'So sánh lãi suất niêm yết của hai sản phẩm có tần suất ghép lãi khác nhau.', 'Quên rằng lãi suất danh nghĩa chưa trừ lạm phát.'],
    go: [['Công cụ tính toán TVM', 'tools', null], ['Hoạch định mục tiêu tài chính', 'wealth', 'goal']],
    quiz: [
      { q: 'Gửi 10 triệu đồng, lãi kép 7%/năm trong 3 năm. Số tiền cuối kỳ (triệu đồng)?', num: () => E().tvm.fv(10, 0.07, 3).value, unit: 'triệu', tol: 0.01, why: 'FV = 10 × 1,07³ = 12,25 triệu.' },
      { q: 'Lãi suất 12%/năm ghép lãi hằng tháng. EAR (%) là bao nhiêu?', num: () => E().tvm.ear(0.12, 12).value, unit: '%', tol: 0.01, why: 'EAR = (1 + 0,12/12)¹² − 1 ≈ 12,68%.' },
      { q: 'Khi lãi suất chiết khấu tăng, giá trị hiện tại của một khoản tiền tương lai cố định sẽ…', o: ['Tăng', 'Giảm', 'Không đổi', 'Không xác định được'], a: 1, why: 'PV = FV/(1+r)ⁿ: mẫu số tăng thì PV giảm. Đây là lý do lãi suất tăng thường gây áp lực lên định giá cổ phiếu.' },
    ], refs: ['cfa', 'bkm'] });

  add({ id: 'l12', m: 'm1', t: 'NPV và IRR — ra quyết định đầu tư', min: 30,
    goals: ['Tính NPV với chuỗi dòng tiền không đều', 'Hiểu IRR là lãi suất làm NPV = 0', 'Biết khi nào IRR gây hiểu lầm'],
    body: ['<b>NPV</b> (giá trị hiện tại ròng) = tổng giá trị hiện tại của mọi dòng tiền, kể cả vốn bỏ ra ban đầu (dòng âm). NPV > 0 nghĩa là dự án tạo ra giá trị vượt chi phí vốn.',
      '<b>IRR</b> là lãi suất chiết khấu làm NPV bằng 0. Quy tắc: chấp nhận khi IRR > chi phí vốn.',
      'Khi hai dự án loại trừ nhau, hoặc dòng tiền đổi dấu nhiều lần (có thể có nhiều IRR hoặc không có IRR), hãy ưu tiên NPV. IRR còn ngầm giả định tái đầu tư dòng tiền với chính mức IRR.',
      'Với dòng tiền theo ngày không đều (ví dụ giao dịch cổ phiếu thực tế), dùng <b>XIRR</b>, cũng chính là lợi suất theo tiền (MWR) ở HP7.'],
    f: [['NPV = Σ CFₜ / (1 + r)ᵗ, t = 0…n', 'CF₀ thường âm (vốn đầu tư)'], ['Tìm IRR: Σ CFₜ / (1 + IRR)ᵗ = 0', 'Giải bằng phương pháp số']],
    ex: { label: 'Đầu tư 1.000, thu 500/năm trong 3 năm, chi phí vốn 10%', run: () => E().tvm.npv(0.1, [-1000, 500, 500, 500]) },
    ex2: { label: 'IRR của cùng dự án', run: () => E().tvm.irr([-1000, 500, 500, 500]) },
    mistakes: ['Chọn dự án IRR cao nhưng quy mô nhỏ, NPV thấp hơn.', 'Bỏ dòng tiền năm 0 ra khỏi công thức NPV.', 'Chiết khấu dòng tiền danh nghĩa bằng lãi suất thực (hoặc ngược lại).'],
    go: [['Công cụ tính toán NPV/IRR', 'tools', null]],
    quiz: [
      { q: 'Dự án: −1.000 hôm nay, +500 mỗi năm trong 3 năm. NPV tại chi phí vốn 10%?', num: () => E().tvm.npv(0.1, [-1000, 500, 500, 500]).value, unit: '', tol: 0.5, why: 'NPV = −1.000 + 500/1,1 + 500/1,1² + 500/1,1³ ≈ 243,43.' },
      { q: 'IRR (%) của dự án trên?', num: () => E().tvm.irr([-1000, 500, 500, 500]).value, unit: '%', tol: 0.05, why: 'IRR ≈ 23,38%: tại mức này tổng PV của các khoản +500 đúng bằng 1.000.' },
      { q: 'Hai dự án loại trừ nhau: A có NPV 300, IRR 18%; B có NPV 450, IRR 15%; cùng chi phí vốn 10%. Theo nguyên tắc tối đa hóa giá trị, chọn…', o: ['A vì IRR cao hơn', 'B vì NPV cao hơn', 'Cả hai', 'Không chọn dự án nào'], a: 1, why: 'NPV đo trực tiếp giá trị tăng thêm; IRR không phản ánh quy mô.' },
    ], refs: ['cfa', 'bkm', 'damodaran'] });

  add({ id: 'l13', m: 'm1', t: 'Lợi suất và rủi ro', min: 30,
    goals: ['Tính lợi suất nắm giữ (HPR) gồm cả cổ tức', 'Phân biệt trung bình số học, trung bình hình học (CAGR)', 'Hiểu độ lệch chuẩn và mức sụt giảm tối đa'],
    body: ['<b>HPR</b> đo tổng lợi suất trong thời gian nắm giữ: chênh lệch giá cộng cổ tức, chia cho giá mua.',
      'Với nhiều kỳ, <b>trung bình hình học</b> (CAGR) phản ánh đúng tăng trưởng tài sản thực tế; trung bình số học luôn ≥ trung bình hình học và chênh lệch lớn hơn khi biến động cao. Ví dụ: +50% rồi −50% có trung bình số học 0% nhưng tài sản thực tế giảm 25%.',
      '<b>Độ lệch chuẩn</b> đo mức dao động của lợi suất quanh giá trị trung bình. Năm hóa từ dữ liệu ngày thường nhân √252 (giả định các ngày độc lập). <b>Mức sụt giảm tối đa</b> (Max Drawdown) đo cú giảm lớn nhất từ đỉnh, gần với cảm nhận rủi ro của nhà đầu tư hơn.',
      'Lợi suất kỳ vọng cao hơn thường đi kèm rủi ro cao hơn; không có lợi suất cao "không rủi ro".'],
    f: [['HPR = (P₁ − P₀ + D) / P₀', 'Lợi suất nắm giữ'], ['CAGR = (V₁/V₀)^(1/năm) − 1', 'Tăng trưởng kép bình quân'], ['σ năm ≈ σ ngày × √252', 'Năm hóa độ lệch chuẩn']],
    ex: { label: 'Mua 20.000, bán 23.000, nhận cổ tức 1.000 đồng/cp', run: () => E().tvm.hpr(20000, 23000, 1000) },
    ex2: { label: 'Tài sản 100 → 75 sau 2 năm', run: () => E().tvm.cagr(100, 75, 2) },
    mistakes: ['Bỏ quên cổ tức khi tính lợi suất.', 'Cộng dồn lợi suất các năm thay vì nhân (1 + r).', 'Dùng trung bình số học để dự phóng tăng trưởng tài sản dài hạn.'],
    go: [['Hiệu suất danh mục', 'portfolio', 'perf'], ['Công cụ tính toán', 'tools', null]],
    quiz: [
      { q: 'Mua 20.000 đồng, bán 23.000 đồng, nhận cổ tức 1.000 đồng. HPR (%)?', num: () => E().tvm.hpr(20000, 23000, 1000).value, unit: '%', tol: 0.05, why: '(23.000 − 20.000 + 1.000)/20.000 = 20%.' },
      { q: 'Danh mục tăng 50% năm 1 rồi giảm 50% năm 2. CAGR (%) sau 2 năm?', num: () => E().tvm.cagr(100, 75, 2).value, unit: '%', tol: 0.05, why: '100 → 150 → 75; CAGR = (75/100)^(1/2) − 1 ≈ −13,40%.' },
      { q: 'Phát biểu nào đúng?', o: ['Trung bình số học luôn nhỏ hơn trung bình hình học', 'Trung bình hình học phản ánh đúng tăng trưởng của tài sản qua nhiều kỳ', 'Độ lệch chuẩn đo lợi suất kỳ vọng', 'Max Drawdown luôn bằng độ lệch chuẩn'], a: 1, why: 'Trung bình hình học tính đến hiệu ứng lãi kép và biến động.' },
    ], refs: ['bkm', 'cfa'] });

  add({ id: 'l14', m: 'm1', t: 'Thị trường chứng khoán Việt Nam vận hành thế nào', min: 25,
    goals: ['Biết các sàn và biên độ dao động giá', 'Hiểu chu kỳ thanh toán, lô giao dịch, chi phí và thuế', 'Biết nguồn công bố thông tin chính thức'],
    updated: 'Quy định trong bài đã đối chiếu tháng 12/2026: hệ thống giao dịch KRX (từ 05/5/2025); Luật Thuế TNCN số 109/2025/QH15 (hiệu lực 01/7/2026, sửa đổi bởi Luật 09/2026/QH16; hướng dẫn tại Nghị định 253/2026/NĐ-CP) và Thông tư 139/2025/TT-BTC (chuyển cổ phiếu niêm yết HNX sang HOSE).',
    body: ['Cổ phiếu niêm yết giao dịch trên <b>HOSE</b> (Sở GDCK TP.HCM), biên độ dao động giá trong ngày <b>±7%</b> so với giá tham chiếu. Cổ phiếu đăng ký giao dịch trên <b>UPCoM</b> có biên độ <b>±15%</b>. Ngày giao dịch đầu tiên của cổ phiếu mới, hoặc sau thời gian dài tạm ngừng, có biên độ riêng.',
      '<b>Thay đổi cuối năm 2026:</b> theo Thông tư 139/2025/TT-BTC (sửa đổi Thông tư 57/2021/TT-BTC), toàn bộ cổ phiếu niêm yết trên <b>HNX</b> (Sở GDCK Hà Nội, biên độ ±10%) phải chuyển sang HOSE chậm nhất ngày 31/12/2026. Lịch đã công bố: phiên cuối tại HNX ngày 23/12/2026, tạm ngừng 24–25/12, giao dịch tại HOSE từ <b>28/12/2026</b>, khi đó áp dụng biên độ ±7%. Khi xem dữ liệu giá lịch sử của các mã này, nhớ rằng biên độ trước và sau ngày chuyển khác nhau.',
      'Chu kỳ thanh toán <b>T+2</b>: cổ phiếu mua và tiền bán về tài khoản trong phiên chiều ngày T+2 (nên còn gọi là "T+1,5"). Lô chẵn 100 cổ phiếu, có giao dịch lô lẻ 1–99 cổ phiếu. Chi phí gồm phí môi giới (tùy công ty chứng khoán) và thuế.',
      '<b>Thuế thu nhập cá nhân</b> theo Luật Thuế TNCN số 109/2025/QH15 (hiệu lực 01/7/2026): chuyển nhượng chứng khoán chịu <b>0,1% trên giá chuyển nhượng từng lần</b>, kể cả khi bán lỗ; thu nhập từ đầu tư vốn, gồm <b>cổ tức bằng tiền</b>, chịu <b>5%</b>. Điểm mới: miễn thuế khi chuyển nhượng chứng chỉ quỹ mở đã nắm giữ từ 2 năm trở lên; cổ tức nhận từ quỹ đầu tư chứng khoán, quỹ đầu tư bất động sản có thể được giảm 50% thuế trong thời hạn Chính phủ quy định.',
      '<b>Hệ thống giao dịch KRX</b> (vận hành tại HOSE từ 05/5/2025) thay đổi một số quy tắc: lệnh ATO/ATC <b>không còn được ưu tiên</b> trước lệnh giới hạn mua giá trần hoặc bán giá sàn đã nhập trước đó, và hiển thị trên bảng giá tại một mức giá cụ thể như lệnh giới hạn; phần chưa khớp của lệnh thị trường MTL chuyển thành lệnh giới hạn ở giá khớp gần nhất cộng (mua) hoặc trừ (bán) một bước giá; được sửa giá <b>hoặc</b> khối lượng (không đồng thời) – sửa giá thì mất thứ tự ưu tiên thời gian, sửa giảm khối lượng thì giữ nguyên; room của nhà đầu tư nước ngoài bị trừ ngay khi nhập lệnh mua; cổ phiếu bị hạn chế giao dịch khớp lệnh định kỳ nhiều lần (15 phút/đợt). Giá khớp lệnh định kỳ là mức giá có khối lượng khớp lớn nhất.',
      'Quy chế giao dịch, biên độ, phí và thuế có thể tiếp tục thay đổi: <b>luôn kiểm tra văn bản hiện hành</b> trên trang của Sở GDCK, UBCKNN và cơ sở dữ liệu văn bản pháp luật trước khi áp dụng.',
      'Doanh nghiệp niêm yết phải công bố BCTC quý, bán niên (soát xét) và năm (kiểm toán), cùng thông tin bất thường, theo Thông tư 96/2020/TT-BTC. Nguồn gốc luôn là trang của Sở GDCK và website doanh nghiệp; số liệu của bên thứ ba cần đối chiếu.',
      'Giá cổ phiếu sau ngày giao dịch không hưởng quyền (chia cổ tức, phát hành thêm) được điều chỉnh: phân tích dài hạn cần dùng <b>giá đã điều chỉnh</b>.'],
    f: [['Giá trần/sàn ≈ Giá tham chiếu × (1 ± biên độ)', 'Làm tròn theo bước giá của từng sàn'], ['Thuế bán = Giá trị bán × 0,1%', 'Mỗi lần chuyển nhượng, không phụ thuộc lãi/lỗ'], ['Thuế cổ tức tiền = Cổ tức nhận × 5%', 'Thu nhập từ đầu tư vốn']],
    ex: null,
    mistakes: ['Dùng giá chưa điều chỉnh để tính lợi suất nhiều năm.', 'Quên chi phí giao dịch và thuế khi đánh giá chiến lược mua bán thường xuyên.', 'Nghĩ rằng bán lỗ thì không phải nộp thuế (thuế 0,1% tính trên giá bán).', 'Áp biên độ ±10% cho mã đã chuyển từ HNX sang HOSE.', 'Tin vào số liệu "trên mạng" mà không đối chiếu BCTC gốc.'],
    go: [['Tổng quan thị trường', 'overview', null], ['Backtest (phí, thuế, lô 100, T+2)', 'backtest', null], ['Nguồn dữ liệu', 'sources', null]],
    quiz: [
      { q: 'Biên độ dao động giá trong ngày của cổ phiếu trên HOSE (thông thường)?', o: ['±5%', '±7%', '±10%', '±15%'], a: 1, why: 'HOSE ±7%, UPCoM ±15%; HNX ±10% áp dụng đến khi cổ phiếu niêm yết chuyển sang HOSE (từ 28/12/2026).' },
      { q: 'Một cổ phiếu niêm yết trên HNX chuyển sang giao dịch tại HOSE từ 28/12/2026. Biên độ áp dụng sau khi chuyển?', o: ['±10% như trước', '±7% của HOSE', '±15%', 'Không giới hạn'], a: 1, why: 'Cổ phiếu giao dịch tại HOSE theo quy chế của HOSE.' },
      { q: 'Nhà đầu tư cá nhân bán cổ phiếu trị giá 200 triệu đồng (bán lỗ). Thuế TNCN phải nộp (triệu đồng)?', num: () => 200 * 0.001, unit: 'triệu', tol: 0.001, why: '200 × 0,1% = 0,2 triệu đồng: thuế tính trên giá chuyển nhượng từng lần, kể cả khi lỗ.' },
      { q: 'Nhận cổ tức tiền mặt 10 triệu đồng. Thuế TNCN 5% (triệu đồng)?', num: () => 10 * 0.05, unit: 'triệu', tol: 0.001, why: '10 × 5% = 0,5 triệu đồng (thu nhập từ đầu tư vốn).' },
      { q: 'Vì sao phải dùng giá đã điều chỉnh khi tính lợi suất dài hạn?', o: ['Để giá trông đẹp hơn', 'Để loại bỏ bước nhảy giá do chia cổ tức/phát hành thêm, không phải do thay đổi giá trị', 'Vì giá chưa điều chỉnh không có thật', 'Vì quy định bắt buộc'], a: 1, why: 'Ngày giao dịch không hưởng quyền làm giá tham chiếu giảm cơ học; không điều chỉnh sẽ ghi nhận "lỗ" giả.' },
      { q: 'Theo hệ thống KRX, phiên ATO: lệnh LO mua giá trần nhập lúc 9h05 và lệnh ATO mua nhập lúc 9h10. Lệnh nào được ưu tiên khớp trước?', o: ['Lệnh ATO, vì ATO luôn ưu tiên', 'Lệnh LO mua giá trần đã nhập trước', 'Hai lệnh khớp đồng thời theo tỷ lệ', 'Lệnh nào khối lượng lớn hơn'], a: 1, why: 'Từ KRX, ATO/ATC không được ưu tiên trước lệnh mua giá trần, bán giá sàn đã nhập trước đó.' },
    ], refs: ['pit', 'tt139', 'lck', 'tt96', 'hose', 'krx', 'ssc', 'owner2'] });

  add({ id: 'l15', m: 'm1', t: 'Giao dịch ký quỹ (margin) và bán khống', min: 30,
    goals: ['Tính lợi suất trên vốn tự có khi mua ký quỹ', 'Tính giá bị gọi ký quỹ', 'Hiểu cơ chế và rủi ro của bán khống; biết quy định tại Việt Nam'],
    updated: 'Đối chiếu tháng 12/2026: tỷ lệ ký quỹ theo Quyết định 87/QĐ-UBCK (2017); bán khống cổ phiếu trên thị trường cơ sở chưa được phép, Bộ Tài chính đang giao nghiên cứu vay – cho vay chứng khoán và bán khống có kiểm soát (theo báo chí). Kiểm tra văn bản hiện hành trước khi áp dụng.',
    body: ['<b>Giao dịch ký quỹ</b>: nhà đầu tư chỉ góp một phần tiền (vốn tự có), phần còn lại vay công ty chứng khoán và dùng chính cổ phiếu mua được làm tài sản bảo đảm. Lợi suất được tính trên <b>vốn tự có</b>, nên đòn bẩy khuếch đại cả lãi và lỗ.',
      'Tại Việt Nam, theo Quy chế ban hành kèm <b>Quyết định 87/QĐ-UBCK</b> (2017): <b>tỷ lệ ký quỹ ban đầu</b> do công ty chứng khoán quy định nhưng không thấp hơn <b>50%</b>; <b>tỷ lệ ký quỹ duy trì</b> không thấp hơn <b>30%</b>. Chỉ cổ phiếu đủ điều kiện mới được cho vay ký quỹ. Khi tỷ lệ ký quỹ (giá trị tài sản − nợ vay)/giá trị tài sản giảm dưới mức duy trì, công ty chứng khoán <b>gọi ký quỹ bổ sung</b>; không nộp đủ thì bị <b>bán giải chấp</b>.',
      '<b>Bán khống</b> (short selling): vay chứng khoán để bán, kỳ vọng mua lại giá thấp hơn rồi trả. Người bán khống phải ký quỹ, trả phí vay chứng khoán và trả cổ tức phát sinh cho bên cho vay. Lỗ <b>không giới hạn</b> về lý thuyết vì giá có thể tăng mãi.',
      'Tại Việt Nam, nhà đầu tư chỉ được bán cổ phiếu có sẵn trong tài khoản (kể cả chứng khoán chờ về); <b>bán khống cổ phiếu trên thị trường cơ sở chưa được phép</b>. Vị thế bán chỉ có trên <b>thị trường phái sinh</b> (hợp đồng tương lai chỉ số). Các bài tập bán khống dưới đây theo thông lệ quốc tế (đơn vị USD như đề gốc).'],
    f: [['Lợi suất ký quỹ = (Tiền bán − Giá vốn + Cổ tức − Lãi vay) / Vốn tự có', 'Vốn tự có = tỷ lệ ký quỹ × giá vốn'], ['Giá bị gọi ký quỹ = Nợ vay / (n × (1 − tỷ lệ duy trì))', 'Từ (P·n − Nợ)/(P·n) = tỷ lệ duy trì'], ['Lợi suất bán khống = [n(P₀ − P₁) + Lãi ký quỹ − Phí vay CK − Cổ tức trả] / Tiền ký quỹ', '']],
    ex: { label: 'Mua ký quỹ: 2.000 cp XYZ giá 21.900, bán sau 3 tháng giá 25.600, cổ tức 500 đ/cp, ký quỹ 50%, lãi vay 10%/năm (đề trong bài giảng OTC)', run: () => E().trading.margin({ shares: 2000, buyPrice: 21900, sellPrice: 25600, dps: 500, equityPct: 0.5, rate: 0.10, months: 3 }) },
    ex2: { label: 'Bán khống: 5.000 cp LMN giá $50, ký quỹ 50% (lãi 8%/năm), phí vay CK 11%/năm, mua lại sau 1 năm giá $45', run: () => E().trading.shortSale({ shares: 5000, sellPrice: 50, buyPrice: 45, marginPct: 0.5, marginRate: 0.08, borrowFee: 0.11, years: 1 }) },
    mistakes: ['Tính lợi suất ký quỹ trên tổng giá trị mua thay vì trên vốn tự có.', 'Quên lãi vay ký quỹ và thuế, phí khi so sánh với mua bằng tiền tự có.', 'Không biết giá bị gọi ký quỹ trước khi vay.', 'Bán khống mà quên cổ tức phải trả cho bên cho vay chứng khoán.', 'Nghĩ rằng có thể bán khống cổ phiếu trên HOSE như ở thị trường Mỹ.'],
    go: [['Công cụ tính toán', 'tools', null], ['Backtest (phí, thuế)', 'backtest', null]],
    quiz: [
      { q: 'Theo đề ký quỹ XYZ ở trên (2.000 cp, 21.900 → 25.600, cổ tức 500 đ/cp, ký quỹ 50%, lãi vay 10%/năm, 3 tháng): lợi suất trên vốn tự có (%)?', num: () => E().trading.margin({ shares: 2000, buyPrice: 21900, sellPrice: 25600, dps: 500, equityPct: 0.5, rate: 0.10, months: 3 }).value, unit: '%', tol: 0.05, why: 'Lợi nhuận = 51.200.000 − 43.800.000 + 1.000.000 − 547.500 = 7.852.500; chia vốn tự có 21.900.000 = 35,86%. Nếu không vay: 19,18%.' },
      { q: 'Cùng đề trên, tỷ lệ ký quỹ duy trì 30%. Giá cổ phiếu giảm xuống dưới mức nào thì bị gọi ký quỹ (đồng)?', num: () => E().trading.margin({ shares: 2000, buyPrice: 21900, sellPrice: 25600, dps: 500, equityPct: 0.5, rate: 0.10, months: 3, maint: 0.3 }).intermediates.callPrice, unit: 'đồng', tol: 1, why: 'Nợ vay 21.900.000 / (2.000 × 0,7) ≈ 15.642,86 đồng/cp.' },
      { q: 'Bán khống 5.000 cp PKF giá $51, ký quỹ 50% (lãi 7,5%/năm), phí vay CK 10,5%/năm, cổ tức $5/cp trong năm, mua lại sau 1 năm giá $48. Lợi suất (%)?', num: () => E().trading.shortSale({ shares: 5000, sellPrice: 51, buyPrice: 48, marginPct: 0.5, marginRate: 0.075, borrowFee: 0.105, years: 1, dps: 5 }).value, unit: '%', tol: 0.05, why: 'Lãi giá 15.000 + lãi ký quỹ 9.562,5 − phí vay 26.775 − cổ tức 25.000 = −27.212,5; chia ký quỹ 127.500 = −21,34%. Giá giảm nhưng vẫn lỗ vì phí vay và cổ tức.' },
      { q: 'Tại Việt Nam (12/2026), nhà đầu tư cá nhân muốn kiếm lời khi thị trường giảm. Công cụ được phép?', o: ['Bán khống cổ phiếu trên HOSE', 'Bán (mở vị thế bán) hợp đồng tương lai chỉ số trên thị trường phái sinh', 'Vay cổ phiếu của bạn bè để bán', 'Đặt lệnh bán cổ phiếu chưa sở hữu'], a: 1, why: 'Bán khống cổ phiếu cơ sở chưa được phép; vị thế bán chỉ có trên thị trường phái sinh.' },
      { q: 'Tỷ lệ ký quỹ ban đầu tối thiểu theo Quyết định 87/QĐ-UBCK?', o: ['30%', '40%', '50%', '70%'], a: 2, why: 'Ban đầu ≥ 50%, duy trì ≥ 30%; công ty chứng khoán có thể quy định cao hơn.' },
    ], refs: ['qd87', 'tt120', 'lck', 'bkm', 'owner', 'ssc'] });

  add({ id: 'l16', m: 'm1', t: 'UPCoM, thị trường OTC và các giao dịch đặc biệt', min: 25,
    goals: ['Phân biệt Sở giao dịch, UPCoM, OTC và "chợ đen"', 'Biết các giao dịch đặc biệt: lô lẻ, thỏa thuận, không hưởng quyền, cổ phiếu quỹ, chào mua công khai', 'Nhận diện quy định cũ trong tài liệu học'],
    updated: 'Đối chiếu tháng 12/2026. Bài giảng OTC dẫn Quyết định 3567/QĐ-BTC (2007) và 108/2008/QĐ-BTC: các văn bản này đã được thay thế; quy định giao dịch hiện hành theo Luật Chứng khoán 2019, Thông tư 120/2020/TT-BTC và quy chế của Sở GDCK. Luôn kiểm tra bản hiện hành.',
    body: ['<b>Thị trường phi tập trung (OTC)</b>: nơi giao dịch chứng khoán không niêm yết trên Sở giao dịch; giá hình thành chủ yếu qua <b>thương lượng, thỏa thuận</b>, có thể có nhiều mức giá cho một chứng khoán cùng lúc, nhà tạo lập thị trường (market maker) yết giá mua – bán. Khác "chợ đen": OTC có tổ chức, có quản lý, giám sát.',
      '<b>UPCoM</b> (do Sở GDCK Hà Nội vận hành) là thị trường có tổ chức cho cổ phiếu công ty đại chúng chưa niêm yết. Quy định thường gặp: biên độ <b>±15%</b>; lô chẵn 100 cổ phiếu, lô lẻ 1–99; khớp lệnh liên tục và thỏa thuận; ngày giao dịch đầu tiên hoặc sau tạm ngừng dài có biên độ riêng (±40%). Rủi ro thanh khoản và minh bạch cao hơn cổ phiếu niêm yết.',
      '<b>Giao dịch đặc biệt</b>: <b>lô lẻ</b> phát sinh khi nhận cổ tức bằng cổ phiếu, cổ phiếu thưởng, thực hiện quyền mua; <b>lô lớn</b> thực hiện bằng phương thức thỏa thuận; <b>ngày giao dịch không hưởng quyền</b>: người mua từ ngày này không nhận cổ tức/quyền của đợt đó, giá tham chiếu được điều chỉnh; <b>cổ phiếu quỹ</b>: cổ phiếu công ty mua lại, không có quyền biểu quyết, không nhận cổ tức; <b>chào mua công khai</b>: bắt buộc khi mua dẫn đến sở hữu từ 25% cổ phiếu có quyền biểu quyết trở lên và các ngưỡng tiếp theo theo Điều 35 Luật Chứng khoán 2019.',
      'Phân biệt với bài giảng gốc: thanh toán cổ phiếu hiện nay theo chu kỳ <b>T+2</b> qua bù trừ đa phương của Tổng công ty Lưu ký và Bù trừ chứng khoán (VSDC); mô tả "T+1 cho giao dịch ≥ 100.000 cổ phiếu" trong tài liệu 2008 không còn áp dụng.'],
    f: [['Giá trần/sàn UPCoM ≈ Giá tham chiếu × (1 ± 15%)', 'Giá tham chiếu UPCoM = bình quân gia quyền giá khớp lệnh phiên liền trước'], ['Giá điều chỉnh khi chia cổ tức tiền = Giá trước ngày GDKHQ − Cổ tức/cp', 'Quy tắc thường dùng của Sở GDCK']],
    ex: null,
    mistakes: ['Coi UPCoM như sàn niêm yết về mức độ minh bạch và thanh khoản.', 'Mua vào ngày giao dịch không hưởng quyền mà vẫn chờ nhận cổ tức.', 'Áp quy định trong tài liệu cũ (2007–2008) cho giao dịch hiện nay.', 'Nhầm OTC (có tổ chức) với mua bán tự do không qua trung gian.'],
    go: [['Tổng quan thị trường', 'overview', null], ['Nguồn dữ liệu', 'sources', null]],
    quiz: [
      { q: 'Biên độ dao động giá thông thường của cổ phiếu UPCoM?', o: ['±7%', '±10%', '±15%', '±20%'], a: 2, why: 'UPCoM ±15%; HOSE ±7%.' },
      { q: 'Điểm khác biệt cốt lõi giữa OTC và Sở giao dịch chứng khoán?', o: ['OTC không có giao dịch', 'OTC giao dịch chủ yếu qua thương lượng, có thể nhiều mức giá cùng lúc; Sở giao dịch khớp lệnh tập trung, một mức giá tại một thời điểm', 'OTC chỉ giao dịch trái phiếu chính phủ', 'Sở giao dịch không có quản lý'], a: 1, why: 'Đấu giá tập trung (Sở GDCK) khác thương lượng – thỏa thuận (OTC).' },
      { q: 'Nhà đầu tư mua cổ phiếu đúng vào ngày giao dịch không hưởng quyền của đợt trả cổ tức. Nhà đầu tư…', o: ['Được nhận cổ tức đợt đó', 'Không được nhận cổ tức đợt đó', 'Được nhận gấp đôi', 'Phải trả lại cổ tức'], a: 1, why: 'Ngày GDKHQ là ngày người mua không còn được hưởng quyền của đợt đó.' },
      { q: 'Lô lẻ cổ phiếu thường phát sinh khi nào?', o: ['Khi công ty trả cổ tức bằng cổ phiếu hoặc phát hành cổ phiếu thưởng', 'Khi giá trần', 'Khi thị trường đóng cửa', 'Khi mua ký quỹ'], a: 0, why: 'Chia theo tỷ lệ tạo ra số cổ phiếu không tròn 100.' },
    ], refs: ['lck', 'tt120', 'hose', 'owner', 'ssc'] });

  // ===================== HP2 =====================
  add({ id: 'l21', m: 'm2', t: 'Hệ thống báo cáo tài chính theo VAS', min: 25,
    goals: ['Biết bộ BCTC gồm những báo cáo nào', 'Phân biệt hợp nhất – riêng, kiểm toán – soát xét', 'Đọc được ý kiến kiểm toán'],
    body: ['Theo Thông tư 200/2014/TT-BTC, bộ BCTC doanh nghiệp gồm: <b>B01-DN</b> Bảng cân đối kế toán, <b>B02-DN</b> Báo cáo kết quả hoạt động kinh doanh, <b>B03-DN</b> Báo cáo lưu chuyển tiền tệ và <b>B09-DN</b> Thuyết minh BCTC. Ngân hàng, công ty chứng khoán, bảo hiểm có mẫu biểu riêng nên không so sánh máy móc với doanh nghiệp sản xuất.',
      'Công ty có công ty con lập cả BCTC <b>riêng</b> và <b>hợp nhất</b>. Phân tích giá trị cho cổ đông dùng số <b>hợp nhất</b>, và lợi nhuận thuộc về <b>cổ đông công ty mẹ</b>.',
      'BCTC năm được <b>kiểm toán</b>, BCTC bán niên được <b>soát xét</b>, BCTC quý thường không được kiểm toán. Đọc kỹ ý kiến kiểm toán: chấp nhận toàn phần, ngoại trừ, trái ngược, từ chối; và các đoạn "vấn đề cần nhấn mạnh".',
      '<b>Thuyết minh</b> là nơi chứa thông tin quan trọng nhất: chính sách kế toán, chi tiết nợ vay, hàng tồn kho, giao dịch bên liên quan, cam kết và nợ tiềm tàng.',
      'Việt Nam đang theo lộ trình áp dụng IFRS (Quyết định 345/QĐ-BTC năm 2020); số liệu theo IFRS và VAS có thể khác nhau.'],
    f: [['Tổng tài sản = Nợ phải trả + Vốn chủ sở hữu', 'Phương trình kế toán: phải luôn cân']],
    ex: null,
    mistakes: ['Trộn số liệu BCTC riêng và hợp nhất.', 'Dùng LNST toàn doanh nghiệp thay cho LNST cổ đông công ty mẹ khi tính EPS.', 'Bỏ qua ý kiến kiểm toán ngoại trừ.'],
    go: [['Dán BCTC doanh nghiệp', 'intake', null], ['Hướng dẫn dán dữ liệu', 'intake', 'guide'], ['Báo cáo tài chính (DEMO)', 'research', 'fs']],
    quiz: [
      { q: 'Mẫu B03-DN theo Thông tư 200 là báo cáo nào?', o: ['Bảng cân đối kế toán', 'Kết quả kinh doanh', 'Lưu chuyển tiền tệ', 'Thuyết minh'], a: 2, why: 'B01 CĐKT, B02 KQKD, B03 LCTT, B09 Thuyết minh.' },
      { q: 'Tính EPS cho cổ đông của tập đoàn có công ty con, dùng lợi nhuận nào?', o: ['LNST BCTC riêng công ty mẹ', 'LNST hợp nhất thuộc cổ đông công ty mẹ', 'Lợi nhuận trước thuế hợp nhất', 'Lợi nhuận gộp'], a: 1, why: 'EPS phản ánh phần lợi nhuận thuộc cổ đông công ty mẹ trên BCTC hợp nhất.' },
      { q: 'Ý kiến kiểm toán nào là tín hiệu cảnh báo nghiêm trọng nhất?', o: ['Chấp nhận toàn phần', 'Chấp nhận toàn phần có đoạn nhấn mạnh', 'Ngoại trừ', 'Từ chối đưa ra ý kiến'], a: 3, why: 'Kiểm toán viên không thu thập được đủ bằng chứng để kết luận về BCTC.' },
    ], refs: ['tt200', 'vas', 'tt96'] });

  add({ id: 'l22', m: 'm2', t: 'Bảng cân đối kế toán', min: 25,
    goals: ['Đọc cơ cấu tài sản và nguồn vốn', 'Nhận diện nợ vay có lãi và tiền mặt', 'Hiểu vốn lưu động'],
    body: ['Bảng cân đối kế toán chụp lại tình hình tài chính <b>tại một thời điểm</b>. Tài sản ngắn hạn: tiền, đầu tư ngắn hạn, phải thu, hàng tồn kho. Tài sản dài hạn: tài sản cố định, xây dựng cơ bản dở dang, đầu tư dài hạn.',
      'Nguồn vốn gồm <b>nợ phải trả</b> (ngắn hạn, dài hạn) và <b>vốn chủ sở hữu</b>. Trong nợ phải trả cần tách <b>nợ vay có lãi</b> (vay ngắn hạn, vay dài hạn, trái phiếu) khỏi nợ không lãi (phải trả người bán, người mua trả trước…). Nợ ròng = Nợ vay − Tiền và tương đương tiền (− đầu tư tài chính ngắn hạn có tính thanh khoản).',
      '<b>Vốn lưu động hoạt động</b> = Phải thu + Hàng tồn kho − Phải trả người bán. Vốn lưu động tăng nhanh hơn doanh thu là dấu hiệu dòng tiền bị "chôn" trong hoạt động.',
      'Đặc thù ngành: bất động sản có hàng tồn kho (dự án) và người mua trả trước rất lớn; ngân hàng có cấu trúc hoàn toàn khác (cho vay, tiền gửi).'],
    f: [['Nợ ròng = Nợ vay ngắn + dài hạn − Tiền và tương đương tiền', ''], ['VLĐ hoạt động = Phải thu + HTK − Phải trả người bán', '']],
    ex: null,
    mistakes: ['Tính cả phải trả người bán vào nợ vay khi tính D/E.', 'Bỏ qua hàng tồn kho tăng đột biến.', 'So sánh cơ cấu tài sản giữa các ngành khác nhau.'],
    go: [['Báo cáo tài chính (DEMO)', 'research', 'fs'], ['Phân tích cơ bản', 'research', 'fa'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'Khoản nào là nợ vay có lãi?', o: ['Phải trả người bán', 'Người mua trả tiền trước', 'Vay và nợ thuê tài chính dài hạn', 'Thuế phải nộp Nhà nước'], a: 2, why: 'Chỉ các khoản vay, nợ thuê tài chính và trái phiếu phát hành mới phát sinh lãi vay.' },
      { q: 'Nợ vay 800 tỷ, tiền và tương đương tiền 300 tỷ. Nợ ròng (tỷ đồng)?', num: () => 800 - 300, unit: 'tỷ', tol: 0.5, why: '800 − 300 = 500 tỷ.' },
      { q: 'Doanh thu tăng 10% nhưng phải thu khách hàng tăng 60%. Điều này gợi ý…', o: ['Chất lượng doanh thu tốt hơn', 'Có thể nới lỏng tín dụng/doanh thu chưa thu được tiền — cần kiểm tra', 'Không có ý nghĩa', 'Doanh nghiệp chắc chắn gian lận'], a: 1, why: 'Đây là tín hiệu cần kiểm tra, không phải kết luận; xem thuyết minh phải thu và dòng tiền.' },
    ], refs: ['tt200', 'penman', 'palepu'] });

  add({ id: 'l23', m: 'm2', t: 'Báo cáo kết quả kinh doanh', min: 25,
    goals: ['Đi từ doanh thu đến lợi nhuận sau thuế', 'Biết EBIT, EBITDA là chỉ tiêu phân tích (không phải chỉ tiêu bắt buộc theo VAS)', 'Tách lợi nhuận cốt lõi khỏi khoản bất thường'],
    body: ['Trình tự: Doanh thu thuần → trừ giá vốn = <b>Lợi nhuận gộp</b> → trừ chi phí bán hàng, quản lý → cộng/trừ doanh thu và chi phí tài chính → lợi nhuận thuần từ HĐKD → cộng lợi nhuận khác = <b>Lợi nhuận trước thuế</b> → trừ thuế TNDN = <b>LNST</b>, trong đó phần thuộc cổ đông công ty mẹ.',
      '<b>EBIT</b> ≈ Lợi nhuận trước thuế + Chi phí lãi vay; <b>EBITDA</b> = EBIT + Khấu hao. Đây là chỉ tiêu phân tích, cách tính có thể khác nhau giữa các nguồn, nên ghi rõ định nghĩa đã dùng.',
      '<b>Lợi nhuận cốt lõi</b> loại bỏ các khoản không lặp lại: lãi bán công ty con, hoàn nhập dự phòng, thanh lý tài sản. Định giá bằng P/E nên dùng lợi nhuận cốt lõi.',
      'Thuế suất thuế TNDN phổ thông tại Việt Nam là 20%; doanh nghiệp có ưu đãi sẽ có thuế suất hiệu dụng thấp hơn.'],
    f: [['Biên lợi nhuận gộp = LN gộp / Doanh thu thuần', ''], ['EBIT ≈ LNTT + Chi phí lãi vay', 'Chỉ tiêu phân tích'], ['EBITDA = EBIT + Khấu hao', '']],
    ex: null,
    mistakes: ['Định giá bằng lợi nhuận có khoản thu nhập bất thường lớn.', 'Cộng nhầm toàn bộ chi phí tài chính (gồm lỗ tỷ giá) thay vì chỉ chi phí lãi vay khi tính EBIT.', 'Quên trừ lợi ích cổ đông không kiểm soát.'],
    go: [['Báo cáo tài chính (DEMO)', 'research', 'fs'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'LNTT 120 tỷ, chi phí lãi vay 30 tỷ, khấu hao 50 tỷ. EBITDA (tỷ đồng)?', num: () => 120 + 30 + 50, unit: 'tỷ', tol: 0.5, why: 'EBIT = 120 + 30 = 150; EBITDA = 150 + 50 = 200.' },
      { q: 'Khoản nào nên loại khỏi lợi nhuận cốt lõi?', o: ['Doanh thu bán hàng chính', 'Lãi từ thanh lý một nhà máy', 'Chi phí bán hàng', 'Giá vốn hàng bán'], a: 1, why: 'Thanh lý tài sản là khoản không lặp lại.' },
      { q: 'Thuế suất thuế TNDN phổ thông tại Việt Nam?', o: ['10%', '15%', '20%', '25%'], a: 2, why: 'Thuế suất phổ thông 20%; có các mức ưu đãi theo ngành/địa bàn.' },
    ], refs: ['tt200', 'penman'] });

  add({ id: 'l24', m: 'm2', t: 'Báo cáo lưu chuyển tiền tệ', min: 25,
    goals: ['Phân biệt CFO, CFI, CFF', 'Hiểu cầu nối LNST → CFO', 'Tính dòng tiền tự do'],
    body: ['Lợi nhuận là con số kế toán theo cơ sở dồn tích; <b>tiền</b> mới là thứ trả lương, trả nợ và trả cổ tức. Ba dòng tiền: <b>CFO</b> (hoạt động kinh doanh), <b>CFI</b> (đầu tư), <b>CFF</b> (tài chính). ΔTiền = CFO + CFI + CFF.',
      'Phần lớn doanh nghiệp Việt Nam lập CFO theo <b>phương pháp gián tiếp</b>: bắt đầu từ lợi nhuận trước thuế, cộng khấu hao, điều chỉnh các khoản không bằng tiền và thay đổi vốn lưu động.',
      '<b>Dòng tiền tự do</b> đơn giản = CFO − Chi đầu tư TSCĐ (CAPEX). FCF âm kéo dài thường phải bù bằng vay nợ hoặc phát hành cổ phiếu.',
      'Lưu ý: theo VAS, lãi vay đã trả có thể nằm trong CFO; cổ tức đã trả nằm trong CFF.'],
    f: [['ΔTiền = CFO + CFI + CFF', ''], ['FCF (đơn giản) = CFO − CAPEX', ''], ['Tỷ lệ CFO/LNST', 'Chất lượng lợi nhuận (HP3)']],
    ex: null,
    mistakes: ['Đánh giá doanh nghiệp chỉ qua lợi nhuận mà không xem CFO.', 'Coi CFI âm luôn là xấu (có thể là đầu tư tăng trưởng).', 'Coi CFF dương luôn là tốt (có thể do vay thêm).'],
    go: [['Báo cáo tài chính (DEMO)', 'research', 'fs'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'CFO 350 tỷ, CAPEX 420 tỷ. FCF đơn giản (tỷ đồng)?', num: () => 350 - 420, unit: 'tỷ', tol: 0.5, why: '350 − 420 = −70 tỷ: cần nguồn tài trợ bên ngoài hoặc tiền tích lũy.' },
      { q: 'Doanh nghiệp có LNST tăng đều nhưng CFO âm 3 năm liền. Điều cần kiểm tra trước tiên?', o: ['Giá cổ phiếu', 'Phải thu và hàng tồn kho', 'Số lượng nhân viên', 'Màu logo'], a: 1, why: 'Lợi nhuận không chuyển thành tiền thường do vốn lưu động phình to.' },
      { q: 'Cổ tức tiền mặt đã trả cho cổ đông nằm ở dòng tiền nào (theo VAS)?', o: ['CFO', 'CFI', 'CFF', 'Không xuất hiện'], a: 2, why: 'Cổ tức đã trả là hoạt động tài chính.' },
    ], refs: ['tt200', 'penman', 'palepu'] });

  // ===================== HP3 =====================
  add({ id: 'l31', m: 'm3', t: 'Khả năng sinh lời và DuPont', min: 30,
    goals: ['Tính ROA, ROE với số bình quân', 'Phân tích ROE bằng DuPont 3 nhân tố', 'Biết ROE cao vì đòn bẩy khác ROE cao vì hiệu quả'],
    body: ['<b>ROE</b> = LNST cổ đông công ty mẹ / VCSH bình quân; <b>ROA</b> = LNST / Tổng tài sản bình quân. Dùng số <b>bình quân</b> đầu kỳ – cuối kỳ vì lợi nhuận phát sinh trong cả kỳ.',
      '<b>DuPont</b> tách ROE = Biên LN ròng × Vòng quay tài sản × Đòn bẩy tài chính. Hai doanh nghiệp cùng ROE 20% có thể rất khác: một nhờ biên lợi nhuận cao, một nhờ vay nợ nhiều.',
      'ROE nhờ đòn bẩy làm tăng rủi ro khi lãi suất tăng hoặc doanh thu giảm. Luôn đặt ROE cạnh D/E và khả năng trả lãi (bài 3.2).',
      '<b>Tăng trưởng bền vững</b> g = b × ROE (b = tỷ lệ lợi nhuận giữ lại): tốc độ doanh nghiệp tăng trưởng bằng lợi nhuận tái đầu tư mà không phải tăng đòn bẩy hay phát hành thêm. Giả định ROE và cơ cấu vốn giữ nguyên.'],
    f: [['ROE = LNST cổ đông mẹ / VCSH bình quân', ''], ['ROE = (LNST/DT) × (DT/TTS) × (TTS/VCSH)', 'DuPont 3 nhân tố'], ['g = b × ROE', 'Tăng trưởng bền vững; b = 1 − tỷ lệ chi trả cổ tức']],
    ex: { label: 'DuPont của DMT (dữ liệu DEMO, kỳ gần nhất)', demo: true, run: () => { const [c, p] = lastTwo(DMT()); return E().ratios.dupont(c, p); } },
    mistakes: ['Dùng VCSH cuối kỳ khi VCSH biến động mạnh (phát hành thêm).', 'Khen ROE cao mà không xem đòn bẩy.', 'So sánh ROE ngân hàng với doanh nghiệp sản xuất.'],
    go: [['Phân tích cơ bản — chỉ số (DEMO)', 'research', 'fa'], ['So sánh cùng ngành', 'research', 'peers'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'ROE 15%, chi trả 40% lợi nhuận làm cổ tức. Tốc độ tăng trưởng bền vững g (%)?', num: () => E().growth.sustainable(1 - 0.4, 0.15).value, unit: '%', tol: 0.05, why: 'b = 1 − 40% = 60%; g = 60% × 15% = 9%.' },
      { q: 'Biên LN ròng 8%, vòng quay tài sản 1,25, đòn bẩy (TTS/VCSH) 2. ROE (%)?', num: () => 0.08 * 1.25 * 2, unit: '%', tol: 0.05, why: '8% × 1,25 × 2 = 20%.' },
      { q: 'Doanh nghiệp A: ROE 20% với đòn bẩy 4 lần; B: ROE 20% với đòn bẩy 1,5 lần. Nhận định hợp lý?', o: ['A và B rủi ro như nhau', 'A phụ thuộc nhiều vào nợ, rủi ro tài chính cao hơn', 'B chắc chắn kém hiệu quả', 'Không thể so sánh'], a: 1, why: 'Cùng ROE nhưng nguồn gốc khác nhau; đòn bẩy cao khuếch đại cả lãi lẫn lỗ.' },
      { q: 'Vì sao dùng VCSH bình quân?', o: ['Để số đẹp hơn', 'Vì lợi nhuận là đại lượng phát sinh trong kỳ, còn VCSH là số dư tại thời điểm', 'Vì luật quy định', 'Không cần thiết'], a: 1, why: 'Khớp đại lượng dòng (lợi nhuận) với đại lượng tồn (VCSH) trong cùng kỳ.' },
    ], refs: ['cfa', 'penman', 'palepu'] });

  add({ id: 'l32', m: 'm3', t: 'Thanh khoản và đòn bẩy', min: 25,
    goals: ['Tính hệ số thanh toán hiện hành, nhanh', 'Đánh giá D/E, Nợ ròng/EBITDA, khả năng trả lãi', 'Đọc ngưỡng an toàn theo ngành'],
    body: ['<b>Thanh toán hiện hành</b> = TSNH / Nợ ngắn hạn; <b>thanh toán nhanh</b> loại hàng tồn kho khỏi tử số vì hàng tồn kho khó chuyển thành tiền nhanh. Một số giáo trình dùng định nghĩa chặt hơn: (Tiền + Đầu tư ngắn hạn + Phải thu) / Nợ ngắn hạn (loại cả trả trước). Trang này dùng (TSNH − HTK); khi so sánh với nguồn khác, kiểm tra họ dùng định nghĩa nào.',
      '<b>D/E</b> = Nợ vay / VCSH; <b>Nợ ròng/EBITDA</b> cho biết cần bao nhiêu năm EBITDA để trả hết nợ ròng; <b>ICR</b> = EBIT / Chi phí lãi vay cho biết lợi nhuận hoạt động gấp bao nhiêu lần lãi vay.',
      'Không có ngưỡng "đúng" chung: ngành tiện ích có dòng tiền ổn định chịu được đòn bẩy cao hơn ngành chu kỳ. Hãy so với chính lịch sử doanh nghiệp và các doanh nghiệp cùng ngành.'],
    f: [['Current ratio = TSNH / Nợ ngắn hạn', ''], ['Quick ratio = (TSNH − HTK) / Nợ ngắn hạn', ''], ['ICR = EBIT / Chi phí lãi vay', ''], ['Nợ ròng / EBITDA', '']],
    ex: { label: 'Khả năng trả lãi (ICR) của DMT (DEMO)', demo: true, run: () => { const a = E().ratios.computeAll(DMT().periods); return a[a.length - 1].icr; } },
    mistakes: ['Dùng tổng nợ phải trả thay cho nợ vay khi tính D/E mà không ghi rõ định nghĩa.', 'Kết luận an toàn chỉ vì current ratio > 1 khi hàng tồn kho ứ đọng.', 'Bỏ qua nợ đến hạn dồn vào một thời điểm (xem thuyết minh).'],
    go: [['Phân tích cơ bản (DEMO)', 'research', 'fa'], ['Rủi ro doanh nghiệp', 'research', 'risk'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'TSNH 900 tỷ, HTK 400 tỷ, Nợ ngắn hạn 500 tỷ. Quick ratio (lần)?', num: () => (900 - 400) / 500, unit: 'lần', tol: 0.01, why: '(900 − 400)/500 = 1,0 lần.' },
      { q: 'EBIT 150 tỷ, chi phí lãi vay 50 tỷ. ICR (lần)?', num: () => 150 / 50, unit: 'lần', tol: 0.01, why: '150/50 = 3 lần.' },
      { q: 'Ngưỡng D/E an toàn nên xác định thế nào?', o: ['Luôn dưới 1', 'Theo đặc thù ngành, độ ổn định dòng tiền và lịch sử doanh nghiệp', 'Càng thấp càng tốt trong mọi trường hợp', 'Theo giá cổ phiếu'], a: 1, why: 'Đòn bẩy hợp lý phụ thuộc rủi ro kinh doanh.' },
    ], refs: ['cfa', 'palepu'] });

  add({ id: 'l33', m: 'm3', t: 'Hiệu quả hoạt động và chu kỳ tiền mặt', min: 25,
    goals: ['Tính DSO, DIO, DPO', 'Tính chu kỳ chuyển đổi tiền mặt (CCC)', 'Liên hệ CCC với nhu cầu vốn lưu động'],
    body: ['<b>DSO</b> (số ngày thu tiền) = Phải thu bình quân / Doanh thu × 365; <b>DIO</b> (số ngày tồn kho) = HTK bình quân / Giá vốn × 365; <b>DPO</b> (số ngày trả tiền) = Phải trả người bán bình quân / Giá vốn × 365.',
      '<b>CCC = DIO + DSO − DPO</b>: số ngày doanh nghiệp phải tự tài trợ từ lúc trả tiền nhà cung cấp đến lúc thu tiền khách hàng. CCC kéo dài → cần nhiều vốn lưu động → thường phải vay ngắn hạn.',
      'Ngành bán lẻ có thể có CCC âm (thu tiền mặt ngay, trả nhà cung cấp sau). Ngành dệt may, thép thường có CCC dài.'],
    f: [['CCC = DIO + DSO − DPO', ''], ['DSO = Phải thu BQ / Doanh thu × 365', '']],
    ex: { label: 'CCC của DMT (DEMO, kỳ gần nhất)', demo: true, run: () => { const [c, p] = lastTwo(DMT()); return E().ratios.ccc(c, p); } },
    mistakes: ['Tính DIO, DPO trên doanh thu thay vì giá vốn (cần ghi rõ nếu làm vậy).', 'Dùng số cuối kỳ của quý mùa vụ để suy ra cả năm.'],
    go: [['Phân tích cơ bản (DEMO)', 'research', 'fa'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'DIO 90 ngày, DSO 45 ngày, DPO 30 ngày. CCC (ngày)?', num: () => 90 + 45 - 30, unit: 'ngày', tol: 0.5, why: '90 + 45 − 30 = 105 ngày.' },
      { q: 'CCC tăng từ 60 lên 110 ngày trong khi doanh thu đi ngang. Tác động thường gặp?', o: ['Dòng tiền kinh doanh cải thiện', 'Nhu cầu vốn lưu động và vay ngắn hạn tăng', 'Biên lợi nhuận gộp tăng', 'Không ảnh hưởng'], a: 1, why: 'Doanh nghiệp phải ứng thêm tiền cho tồn kho/phải thu.' },
      { q: 'Doanh nghiệp nào dễ có CCC âm?', o: ['Chuỗi bán lẻ thu tiền mặt', 'Nhà máy đóng tàu', 'Doanh nghiệp bất động sản', 'Nhà sản xuất thiết bị'], a: 0, why: 'Thu tiền ngay khi bán, trả nhà cung cấp theo kỳ hạn tín dụng.' },
    ], refs: ['cfa', 'palepu'] });

  add({ id: 'l34', m: 'm3', t: 'Chất lượng lợi nhuận và dấu hiệu cảnh báo', min: 25,
    goals: ['Dùng CFO/LNST và tỷ lệ dồn tích', 'Nhận diện các dấu hiệu cảnh báo kế toán phổ biến', 'Biết giới hạn: cảnh báo ≠ kết luận gian lận'],
    body: ['Lợi nhuận chất lượng cao là lợi nhuận <b>lặp lại được</b> và <b>chuyển hóa thành tiền</b>. Thước đo đơn giản: CFO/LNST nhiều năm liền quanh hoặc trên 1.',
      '<b>Tỷ lệ dồn tích</b> (accrual ratio) = (LNST − CFO) / Tổng tài sản bình quân: càng cao, phần lợi nhuận "trên giấy" càng lớn.',
      'Dấu hiệu cảnh báo thường gặp: phải thu/HTK tăng nhanh hơn doanh thu; vốn hóa chi phí bất thường; thay đổi chính sách khấu hao/dự phòng; giao dịch bên liên quan lớn; lợi nhuận khác chiếm tỷ trọng cao; thay đổi kiểm toán viên; ý kiến kiểm toán ngoại trừ.',
      'Đây là tín hiệu để <b>đặt câu hỏi và đọc thuyết minh</b>, không phải bằng chứng gian lận.'],
    f: [['CFO / LNST', ''], ['Accrual ratio = (LNST − CFO) / TTS bình quân', '']],
    ex: { label: 'Tỷ lệ CFO/LNST của DMT (DEMO)', demo: true, run: () => { const a = E().ratios.computeAll(DMT().periods); return a[a.length - 1].cfoNi; } },
    mistakes: ['Kết luận gian lận chỉ từ một tỷ số.', 'Xem CFO một năm đơn lẻ (CFO dao động theo mùa vụ, nên xem nhiều năm).'],
    go: [['Phân tích cơ bản (DEMO)', 'research', 'fa'], ['Rủi ro (Risk Register)', 'research', 'risk'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'LNST 200 tỷ, CFO 80 tỷ, TTS bình quân 2.000 tỷ. Accrual ratio (%)?', num: () => (200 - 80) / 2000, unit: '%', tol: 0.05, why: '(200 − 80)/2.000 = 6%.' },
      { q: 'Phát biểu nào đúng?', o: ['CFO/LNST thấp một năm là bằng chứng gian lận', 'Dấu hiệu cảnh báo là lý do đọc kỹ thuyết minh, không phải kết luận', 'Lợi nhuận khác càng lớn càng tốt', 'Thay đổi kiểm toán viên không có ý nghĩa'], a: 1, why: 'Phân tích chuyên nghiệp tách bạch tín hiệu và bằng chứng.' },
    ], refs: ['penman', 'palepu', 'cfa'] });

  // ===================== HP4 =====================
  add({ id: 'l41', m: 'm4', t: 'Kinh tế vĩ mô cho nhà đầu tư', min: 30,
    goals: ['Biết bộ dữ liệu vĩ mô cốt lõi và nguồn chính thức', 'Hiểu kênh truyền dẫn lãi suất – tỷ giá – lạm phát', 'Xác định pha chu kỳ (đồng hồ đầu tư)'],
    body: ['Phân tích cơ bản đi theo hai hướng: <b>từ trên xuống (top-down)</b>: nền kinh tế và thị trường → ngành → doanh nghiệp; hoặc <b>từ dưới lên (bottom-up)</b>: chọn doanh nghiệp tốt (quy mô, thị phần, sản phẩm) → kiểm tra ngành → chọn thời điểm vĩ mô. Bài này là bước đầu của hướng top-down.',
      'Dữ liệu cốt lõi: <b>GDP</b> (tăng trưởng), <b>CPI</b> (lạm phát), <b>lãi suất</b> điều hành và liên ngân hàng, <b>tỷ giá</b> USD/VND, <b>tín dụng</b> và cung tiền, <b>xuất nhập khẩu</b>, PMI, bán lẻ. Nguồn: Cơ quan thống kê quốc gia, Ngân hàng Nhà nước.',
      'Kênh truyền dẫn: Lãi suất ↑ → chi phí vốn ↑ (WACC tăng, giá trị hiện tại giảm) → cầu tín dụng ↓ → doanh thu/lợi nhuận doanh nghiệp chịu áp lực. Tỷ giá ↑ có lợi cho doanh nghiệp xuất khẩu, bất lợi cho doanh nghiệp vay nợ ngoại tệ hoặc nhập khẩu đầu vào.',
      '<b>Lãi suất thực</b> ≈ lãi suất danh nghĩa − lạm phát (chính xác: (1 + i)/(1 + π) − 1).',
      '<b>Đồng hồ đầu tư</b> (Merrill Lynch, 2004) chia chu kỳ theo hai trục tăng trưởng và lạm phát: Phục hồi (tăng trưởng ↑, lạm phát ↓), Mở rộng/nóng lên (↑, ↑), Đình lạm (↓, ↑), Suy thoái (↓, ↓). Đây là khung tham khảo, không phải quy luật.',
      'Bất ngờ so với kỳ vọng thường quan trọng hơn bản thân con số.',
      '<b>Công cụ chính sách tiền tệ của Ngân hàng Nhà nước</b>: nghiệp vụ thị trường mở (OMO: mua/bán giấy tờ có giá, phát hành tín phiếu để bơm/hút tiền), lãi suất tái cấp vốn và tái chiết khấu, tỷ lệ dự trữ bắt buộc, trần lãi suất tiền gửi ngắn hạn, và đặc thù Việt Nam là <b>hạn mức tăng trưởng tín dụng</b> ("room tín dụng") giao cho từng ngân hàng. Cung tiền M2 và tín dụng tăng nhanh thường hỗ trợ thanh khoản thị trường chứng khoán; NHNN hút tiền qua tín phiếu, lãi suất liên ngân hàng tăng là tín hiệu thắt chặt.'],
    f: [['Lãi suất thực = (1 + i) / (1 + π) − 1', 'Phương trình Fisher'], ['Bất ngờ = Thực tế − Kỳ vọng', '']],
    ex: null,
    mistakes: ['Mặc định một biến vĩ mô luôn tác động cùng chiều đến mọi ngành.', 'Dùng số liệu vĩ mô không ghi kỳ và nguồn.', 'Bỏ qua độ trễ tác động của chính sách tiền tệ.'],
    go: [['Kinh tế vĩ mô — bảng điều khiển', 'macro', null], ['Danh sách dữ liệu cần lấy', 'macro', 'need'], ['Dán số liệu vĩ mô', 'macro', 'input']],
    quiz: [
      { q: 'Lãi suất danh nghĩa 7%, lạm phát 3%. Lãi suất thực theo Fisher (%)?', num: () => 1.07 / 1.03 - 1, unit: '%', tol: 0.02, why: '1,07/1,03 − 1 ≈ 3,88% (xấp xỉ 7 − 3 = 4%).' },
      { q: 'Tăng trưởng tăng tốc và lạm phát cũng tăng: pha nào của đồng hồ đầu tư?', o: ['Phục hồi', 'Mở rộng / nóng lên', 'Đình lạm', 'Suy thoái'], a: 1, why: 'Tăng trưởng ↑ và lạm phát ↑ là pha nóng lên.' },
      { q: 'VND mất giá mạnh so với USD. Doanh nghiệp nào thường chịu bất lợi trực tiếp?', o: ['Doanh nghiệp xuất khẩu thu USD, không vay USD', 'Doanh nghiệp vay nợ bằng USD, doanh thu bằng VND', 'Doanh nghiệp không có giao dịch ngoại tệ', 'Tất cả như nhau'], a: 1, why: 'Nợ USD quy đổi tăng, phát sinh lỗ tỷ giá.' },
      { q: 'Ngân hàng Nhà nước phát hành tín phiếu với khối lượng lớn trên thị trường mở. Tác động trực tiếp?', o: ['Bơm thêm tiền vào hệ thống', 'Hút bớt tiền khỏi hệ thống, gây áp lực tăng lãi suất liên ngân hàng', 'Giảm tỷ lệ dự trữ bắt buộc', 'Nới room tín dụng'], a: 1, why: 'Ngân hàng mua tín phiếu thì tiền chuyển về NHNN: thanh khoản giảm, lãi suất liên ngân hàng có xu hướng tăng.' },
    ], refs: ['clock', 'sbv', 'gso', 'cfa', 'owner2'] });

  add({ id: 'l42', m: 'm4', t: 'Phân tích ngành', min: 25,
    goals: ['Áp dụng mô hình 5 áp lực cạnh tranh của Porter', 'Dùng PESTEL cho yếu tố bên ngoài', 'Xác định chu kỳ sống và tính chu kỳ của ngành'],
    body: ['<b>5 áp lực cạnh tranh</b> (Porter): đối thủ hiện tại, đối thủ tiềm năng (rào cản gia nhập), sản phẩm thay thế, quyền lực nhà cung cấp, quyền lực khách hàng. Áp lực càng mạnh, lợi nhuận ngành càng khó duy trì.',
      '<b>PESTEL</b>: Chính trị, Kinh tế, Xã hội, Công nghệ, Môi trường, Pháp lý — các yếu tố ngoài tầm kiểm soát của doanh nghiệp.',
      '<b>Chu kỳ sống ngành</b>: khởi phát → tăng trưởng → bão hòa → suy thoái. Ngành <b>chu kỳ</b> (thép, chứng khoán, bất động sản) có lợi nhuận biến động mạnh theo kinh tế; P/E thấp ở đỉnh lợi nhuận có thể là bẫy.',
      'Chuỗi giá trị (thượng – trung – hạ nguồn) giúp hiểu ai nắm quyền định giá.',
      '<b>Độ nhạy với chu kỳ kinh tế</b> của một ngành phụ thuộc 3 yếu tố: độ nhạy của doanh số với chu kỳ (hàng thiết yếu thấp, hàng xa xỉ/vật liệu cao), <b>đòn bẩy hoạt động</b> (chi phí cố định càng lớn, lợi nhuận càng biến động khi doanh thu đổi) và <b>đòn bẩy tài chính</b> (nợ vay càng nhiều, lợi nhuận cho cổ đông càng biến động).'],
    f: [],
    ex: null,
    mistakes: ['Kết luận về ngành mà không có số liệu cung cầu/thị phần.', 'Mua cổ phiếu ngành chu kỳ vì P/E thấp ở đỉnh chu kỳ.'],
    go: [['Phân tích ngành', 'industry', null], ['So sánh cùng ngành', 'research', 'peers']],
    quiz: [
      { q: 'Yếu tố nào thuộc "rào cản gia nhập" trong mô hình Porter?', o: ['Lợi thế quy mô và vốn đầu tư lớn', 'Lạm phát', 'Giá cổ phiếu', 'Cổ tức'], a: 0, why: 'Rào cản cao làm giảm mối đe dọa từ đối thủ tiềm năng.' },
      { q: 'Ngành chu kỳ đang ở đỉnh lợi nhuận, P/E rất thấp. Rủi ro chính?', o: ['Không có rủi ro', 'Lợi nhuận có thể giảm mạnh khiến P/E thực tế tăng', 'Cổ tức chắc chắn tăng', 'Thanh khoản giảm'], a: 1, why: 'P/E thấp phản ánh lợi nhuận đỉnh chu kỳ, không phải giá rẻ.' },
    ], refs: ['porter', 'cfa', 'palepu'] });

  add({ id: 'l43', m: 'm4', t: 'Mô hình kinh doanh, lợi thế cạnh tranh và quản trị', min: 25,
    goals: ['Mô tả doanh nghiệp kiếm tiền thế nào', 'Đối chiếu ROIC với WACC để nhận diện lợi thế', 'Đánh giá quản trị và phân bổ vốn'],
    body: ['Trả lời 4 câu: Bán gì? Cho ai? Chi phí chính là gì? Vì sao khách hàng chọn doanh nghiệp này?',
      'Doanh nghiệp <b>tạo giá trị</b> khi <b>ROIC > WACC</b> trong thời gian dài. Lợi thế cạnh tranh bền vững (moat) đến từ: chi phí thấp, thương hiệu, hiệu ứng mạng lưới, chi phí chuyển đổi, tài sản vô hình/giấy phép.',
      '<b>Chiến lược cạnh tranh tổng quát</b> (Porter): <b>dẫn đầu chi phí</b> (quy mô lớn, hiệu ứng học tập, phân bổ chi phí cố định cho sản lượng lớn) hoặc <b>khác biệt hóa</b> (sản phẩm, thương hiệu, thiết kế mà khách hàng sẵn sàng trả giá cao hơn). <b>SWOT</b> tổng hợp điểm mạnh, điểm yếu (bên trong) và cơ hội, thách thức (bên ngoài); mỗi ý cần bằng chứng từ số liệu hoặc công bố, không chỉ là nhận định.',
      'Quản trị: lịch sử hoàn thành kế hoạch, phân bổ vốn (đầu tư, cổ tức, phát hành), giao dịch bên liên quan, cơ cấu sở hữu, quyền lợi cổ đông nhỏ. Đánh giá dựa trên bằng chứng công bố, không dựa trên tin đồn.'],
    f: [['ROIC = NOPAT / Vốn đầu tư', 'NOPAT = EBIT × (1 − t). Một số giáo trình dùng (LN ròng + Chi phí lãi vay) / Tổng vốn đầu tư bình quân — gần đúng, nhưng bỏ qua lá chắn thuế của lãi vay'], ['Giá trị tạo ra ≈ (ROIC − WACC) × Vốn đầu tư', 'Lợi nhuận kinh tế']],
    ex: { label: 'ROIC của DMT (DEMO)', demo: true, run: () => { const a = E().ratios.computeAll(DMT().periods); return a[a.length - 1].roic; } },
    mistakes: ['Gọi mọi doanh nghiệp đầu ngành là có moat.', 'Tăng trưởng bằng mọi giá khi ROIC < WACC (phá hủy giá trị).'],
    go: [['Mô hình kinh doanh (DEMO)', 'research', 'biz'], ['Hồ sơ doanh nghiệp', 'research', 'profile']],
    quiz: [
      { q: 'ROIC 9%, WACC 11%, doanh nghiệp tăng vốn đầu tư mạnh để tăng trưởng. Tác động đến giá trị?', o: ['Tạo giá trị', 'Phá hủy giá trị', 'Không ảnh hưởng', 'Không xác định'], a: 1, why: 'Mỗi đồng vốn mới sinh lời thấp hơn chi phí vốn.' },
      { q: 'EBIT 500 tỷ, thuế suất 20%, vốn đầu tư 3.200 tỷ. ROIC (%)?', num: () => E().valuation.nopat(500, 0.2).value / 3200, unit: '%', tol: 0.05, why: 'NOPAT = 500 × 0,8 = 400; ROIC = 400/3.200 = 12,5%.' },
    ], refs: ['mckinsey', 'porter', 'palepu'] });

  add({ id: 'l44', m: 'm4', t: 'Rủi ro tín dụng, lãi suất, tỷ giá: doanh nghiệp phòng ngừa thế nào và nhà đầu tư đọc ở đâu', min: 35,
    goals: ['Nhận diện rủi ro tín dụng thương mại, rủi ro lãi suất, rủi ro tỷ giá trong hoạt động doanh nghiệp', 'Biết các cách phòng ngừa: chính sách bán chịu, bao thanh toán, hoán đổi lãi suất, kỳ hạn, thị trường tiền tệ', 'Tìm dấu vết các rủi ro này trên BCTC và thuyết minh'],
    updated: 'Đối chiếu tháng 12/2026: giao dịch ngoại tệ giữa ngân hàng và doanh nghiệp theo Thông tư 02/2021/TT-NHNN (đã sửa đổi); kế toán chênh lệch tỷ giá theo VAS 10 và Thông tư 200/2014/TT-BTC. Kiểm tra bản hiện hành trước khi áp dụng.',
    body: ['Ngoài rủi ro kinh doanh (bán được hàng hay không), doanh nghiệp còn gánh các <b>rủi ro tài chính</b>: khách hàng không trả tiền (<b>tín dụng</b>), chi phí vay biến động (<b>lãi suất</b>), giá trị ngoại tệ thay đổi (<b>tỷ giá</b>) và vay quá nhiều so với khả năng tạo tiền (<b>đòn bẩy</b>, xem bài đòn bẩy ở HP5). Quản trị rủi ro không phải là xóa bỏ rủi ro mà là quyết định giữ phần nào, chuyển phần nào cho người khác và trả giá bao nhiêu.',
      '<b>Rủi ro tín dụng thương mại</b> xuất hiện khi bán chịu. Một chính sách bán chịu gồm: <b>tiêu chuẩn</b> cấp tín dụng (thường xét theo 5C: tư cách, năng lực trả nợ, vốn, tài sản bảo đảm, điều kiện kinh tế), <b>thời hạn</b> và <b>chiết khấu thanh toán sớm</b>, cách <b>thu nợ</b>. Nới lỏng bán chịu giúp tăng doanh thu nhưng làm phải thu, chi phí vốn và nợ xấu tăng; chỉ nên nới khi lợi nhuận tăng thêm lớn hơn các chi phí đó. Công cụ chuyển rủi ro: thư tín dụng (L/C), bảo lãnh ngân hàng, bảo hiểm tín dụng, <b>bao thanh toán</b> (bán khoản phải thu cho ngân hàng/công ty tài chính để nhận tiền sớm, có hoặc không có quyền truy đòi).',
      '<b>Rủi ro lãi suất</b>: doanh nghiệp vay lãi <b>thả nổi</b> chịu chi phí lãi tăng khi lãi suất thị trường tăng; doanh nghiệp vay <b>cố định</b> thì mất phần lợi khi lãi suất giảm. Cách quản lý: cân đối kỳ hạn tài sản – nợ, kết hợp vay cố định và thả nổi, dùng <b>hợp đồng hoán đổi lãi suất</b> (hai bên chỉ trao đổi phần chênh lệch tiền lãi trên cùng số tiền danh nghĩa). Vay thả nổi rồi ký hoán đổi để trả cố định gần tương đương một khoản vay lãi cố định.',
      '<b>Rủi ro tỷ giá</b> có ba dạng: <b>giao dịch</b> (khoản phải thu, phải trả, khoản vay bằng ngoại tệ đến hạn khi tỷ giá đã đổi), <b>chuyển đổi</b> (hợp nhất công ty con ở nước ngoài) và <b>kinh tế</b> (sức cạnh tranh dài hạn thay đổi theo tỷ giá). Doanh nghiệp nhập khẩu nguyên liệu, vay USD sẽ thiệt khi VND mất giá; doanh nghiệp xuất khẩu thì ngược lại.',
      'Các cách phòng ngừa tỷ giá, từ đơn giản đến dùng công cụ: dự báo tỷ giá khi lập kế hoạch; chọn đồng tiền ghi trên hợp đồng; <b>cân đối tự nhiên</b> (doanh thu và chi phí, tài sản và nợ cùng một ngoại tệ); lập quỹ dự phòng; <b>phòng ngừa qua thị trường tiền tệ</b> (vay ngoại tệ ngay bằng hiện giá khoản sẽ thu, đổi sang VND và gửi, khi thu tiền thì trả nợ); và các giao dịch với ngân hàng theo Thông tư 02/2021/TT-NHNN: <b>giao ngay</b> (thanh toán tối đa 2 ngày làm việc), <b>kỳ hạn</b> (chốt tỷ giá cho ngày tương lai), <b>hoán đổi</b>, <b>quyền chọn</b> (trả phí để có quyền, không có nghĩa vụ). Tỷ giá kỳ hạn lý thuyết tuân theo ngang giá lãi suất: đồng tiền lãi suất cao hơn có tỷ giá kỳ hạn yếu đi tương ứng. Vì vậy chốt kỳ hạn và vay – gửi trên thị trường tiền tệ cho cùng kết quả nếu không có chênh lệch phí.',
      '<b>Nhà đầu tư đọc ở đâu?</b> Thuyết minh BCTC: khoản vay (đồng tiền, lãi suất cố định hay thả nổi, kỳ hạn), phải thu và <b>dự phòng phải thu khó đòi</b>, nợ quá hạn, khách hàng lớn; Báo cáo kết quả kinh doanh: <b>lãi/lỗ chênh lệch tỷ giá</b> trong doanh thu và chi phí tài chính (theo VAS 10, số dư tiền tệ có gốc ngoại tệ được đánh giá lại cuối kỳ, nên lỗ tỷ giá có thể là chưa thực hiện). Ước lượng nhanh độ nhạy: Δ chi phí lãi ≈ nợ thả nổi × Δ lãi suất; Δ lỗ tỷ giá ≈ nợ ngoại tệ ròng × % VND mất giá.'],
    f: [['F = S × (1 + r_VND × n/360) / (1 + r_ngoại tệ × n/360)', 'Tỷ giá kỳ hạn lý thuyết (ngang giá lãi suất có phòng ngừa, lãi đơn)'], ['VND chốt = A / (1 + r_f T) × S × (1 + r_d T)', 'Phòng ngừa khoản phải thu ngoại tệ A qua thị trường tiền tệ'], ['Thanh toán ròng hoán đổi = N × (r_thả nổi − r_cố định) × kỳ', 'Góc nhìn bên trả cố định – nhận thả nổi'], ['Δ chi phí lãi ≈ Nợ thả nổi × Δ lãi suất', 'Độ nhạy lãi suất trên BCTC']],
    ex: { label: 'Ví dụ giả định: tỷ giá giao ngay 25.000 VND/USD, lãi suất VND 6%/năm, USD 4%/năm, kỳ hạn 90 ngày', run: () => E().fx.forwardRate({ spot: 25000, rd: 0.06, rf: 0.04, days: 90 }) },
    ex2: { label: 'Ví dụ giả định: vay thả nổi 1.000 tỷ, hoán đổi trả cố định 8%; kỳ 6 tháng lãi thả nổi là 9%', run: () => E().fx.swapNet({ notional: 1000, fixed: 0.08, floating: 0.09, period: 0.5 }) },
    mistakes: ['Thấy lỗ tỷ giá một quý rồi kết luận doanh nghiệp kinh doanh kém (phần lớn có thể là đánh giá lại số dư, chưa thực hiện).', 'Chỉ nhìn tổng nợ vay mà không đọc đồng tiền và loại lãi suất trong thuyết minh.', 'Nghĩ hợp đồng kỳ hạn giúp "lời" thêm: nó chỉ khóa giá, đổi lấy việc bỏ lỡ biến động có lợi.', 'Bỏ qua dự phòng phải thu khó đòi tăng trong khi doanh thu bán chịu tăng nhanh.'],
    go: [['Phân tích cơ bản: vay nợ, phải thu', 'research', 'fa'], ['Rủi ro doanh nghiệp', 'research', 'risk'], ['Kinh tế vĩ mô: lãi suất, tỷ giá', 'macro', null], ['Công cụ tính toán (tỷ giá kỳ hạn)', 'tools', 'fwd']],
    quiz: [
      { q: 'Tỷ giá giao ngay 25.000 VND/USD, lãi suất VND 6%/năm, USD 4%/năm. Tỷ giá kỳ hạn 90 ngày lý thuyết (VND/USD, quy ước 360 ngày)?', num: () => E().fx.forwardRate({ spot: 25000, rd: 0.06, rf: 0.04, days: 90 }).value, unit: 'đồng', tol: 1, why: '25.000 × 1,015 / 1,01 ≈ 25.123,76: USD lãi suất thấp hơn nên giá kỳ hạn cao hơn giao ngay.' },
      { q: 'Doanh nghiệp xuất khẩu sẽ thu 100.000 USD sau 90 ngày, dùng thị trường tiền tệ để phòng ngừa (cùng số liệu trên). Số VND chốt được (đồng)?', num: () => E().fx.moneyMarketHedge({ amount: 100000, spot: 25000, rd: 0.06, rf: 0.04, days: 90 }).value, unit: 'đồng', tol: 1000, why: 'Vay 100.000 / 1,01 = 99.009,90 USD, đổi được 2.475,25 triệu đồng, gửi 90 ngày thành ≈ 2.512,4 triệu đồng: đúng bằng chốt theo tỷ giá kỳ hạn lý thuyết.' },
      { q: 'Vay thả nổi 1.000 tỷ, đã hoán đổi trả cố định 8%. Kỳ 6 tháng tới lãi thả nổi là 9%. Bên doanh nghiệp nhận (+) hay trả (−) ròng từ hợp đồng hoán đổi bao nhiêu tỷ?', num: () => E().fx.swapNet({ notional: 1000, fixed: 0.08, floating: 0.09, period: 0.5 }).value, unit: 'tỷ', tol: 0.01, why: '1.000 × (9% − 8%) × 0,5 = +5 tỷ: khoản nhận này bù đúng phần lãi vay tăng, chi phí ròng giữ ở 8%.' },
      { q: 'Doanh nghiệp vay 50 triệu USD, không có doanh thu ngoại tệ. VND mất giá 3% trong năm. Tác động thường thấy trên BCTC?', o: ['Doanh thu tăng 3%', 'Lỗ chênh lệch tỷ giá khoảng 1,5 triệu USD quy đổi, ghi vào chi phí tài chính', 'Không ảnh hưởng vì chưa trả nợ', 'Vốn chủ sở hữu tăng'], a: 1, why: 'Số dư nợ ngoại tệ được đánh giá lại cuối kỳ theo VAS 10; lỗ ghi vào chi phí tài chính dù chưa trả.' },
      { q: 'Cách phòng ngừa nào không cần ký hợp đồng phái sinh?', o: ['Hợp đồng kỳ hạn', 'Quyền chọn ngoại tệ', 'Cân đối tự nhiên: vay và chi phí bằng chính đồng ngoại tệ doanh nghiệp thu về', 'Hoán đổi ngoại tệ'], a: 2, why: 'Doanh thu và nợ cùng đồng tiền tự triệt tiêu một phần biến động.' },
    ], refs: ['tt02', 'vas10', 'hull', 'brigham', 'owner3'] });

  add({ id: 'l45', m: 'm4', t: 'Tái cấu trúc doanh nghiệp: M&A, chia – tách, phục hồi và phá sản', min: 35,
    goals: ['Phân biệt mua lại, sáp nhập, hợp nhất, chia, tách, giải thể, phá sản', 'Tính lợi ích cộng hưởng và NPV của thương vụ với cổ đông bên mua (trả tiền, trả cổ phiếu)', 'Đọc tin M&A, chia tách dưới góc nhìn cổ đông'],
    updated: 'Đối chiếu tháng 12/2026: tổ chức lại doanh nghiệp theo Luật Doanh nghiệp 2020 (sửa đổi 2025); phá sản theo Luật Phục hồi, phá sản 2025 (142/2025/QH15, hiệu lực 01/3/2026) thay cho Luật Phá sản 2014. Kiểm tra văn bản hiện hành và văn bản hướng dẫn.',
    body: ['Doanh nghiệp <b>tái cấu trúc</b> khi chiến lược cũ không còn phù hợp: tăng trưởng chậm, muốn mở rộng nhanh, mảng kinh doanh kém hiệu quả, hoặc gặp khó khăn tài chính. Có thể tái cấu trúc tài sản (mua, bán, tách mảng), nguồn vốn (cơ cấu lại nợ, phát hành, mua lại cổ phiếu) hoặc tổ chức.',
      '<b>Các hình thức tổ chức lại theo Luật Doanh nghiệp</b>: <b>chia</b> — công ty cũ chấm dứt tồn tại, tài sản và cổ đông chuyển sang hai hay nhiều công ty mới; <b>tách</b> — công ty cũ vẫn hoạt động, chuyển một phần tài sản, nghĩa vụ sang công ty mới; <b>hợp nhất</b> — hai hay nhiều công ty gộp thành một công ty mới, các công ty cũ chấm dứt; <b>sáp nhập</b> — công ty bị sáp nhập chuyển toàn bộ sang công ty nhận sáp nhập rồi chấm dứt. <b>Mua lại</b> (acquisition) là mua đủ cổ phần hoặc tài sản để kiểm soát; hai pháp nhân có thể vẫn tồn tại.',
      '<b>Theo quan hệ ngành</b>: M&A <b>ngang</b> (cùng ngành, cùng khâu — tăng thị phần, có thể bị xem xét về tập trung kinh tế), <b>dọc</b> (với nhà cung cấp hoặc khách hàng — kiểm soát chuỗi giá trị), <b>tổ hợp</b> (ngành không liên quan — đa dạng hóa; nhưng cổ đông tự đa dạng hóa được với chi phí thấp, nên lý do này hiếm khi tạo giá trị). <b>Cách tiến hành</b>: thương lượng với ban điều hành và cổ đông lớn; <b>chào mua công khai</b> (ở Việt Nam bắt buộc khi mua đạt các ngưỡng sở hữu theo Luật Chứng khoán, từ 25% trở lên); gom cổ phiếu trên thị trường; vận động cổ đông bỏ phiếu thay ban điều hành; hoặc chỉ mua tài sản.',
      '<b>Giá trị của thương vụ</b>: bên mua chỉ có lợi khi <b>lợi ích cộng hưởng</b> lớn hơn <b>phần trả thêm</b> cho cổ đông bên bán. Cộng hưởng là dòng tiền tăng thêm do gộp lại: ΔCF = Δ doanh thu + Δ tiết kiệm chi phí + Δ lợi ích thuế + Δ tiết kiệm vốn đầu tư, chiết khấu về hiện tại. NPV với bên mua = cộng hưởng − (giá trả − giá trị bên bán). Trả bằng <b>cổ phiếu</b> thì cổ đông bên bán trở thành cổ đông công ty sau sáp nhập, cùng hưởng (và cùng chịu rủi ro) cộng hưởng, nên chi phí thật phụ thuộc giá cổ phiếu sau thương vụ.',
      '<b>Phục hồi, phá sản, giải thể</b>: <b>giải thể</b> là tự chấm dứt khi còn khả năng thanh toán hết nợ (hết hạn hoạt động, chủ sở hữu quyết định, bị thu hồi giấy chứng nhận…). <b>Phá sản</b> là tình trạng mất khả năng thanh toán và bị Tòa án tuyên bố. Luật Phục hồi, phá sản 2025 đặt thủ tục <b>phục hồi</b> lên trước: doanh nghiệp mất khả năng thanh toán có thể được lập phương án tái cơ cấu nợ, hoạt động dưới sự giám sát trước khi tính đến thanh lý. Kiệt quệ tài chính tốn kém thật (chi phí pháp lý, mất khách hàng, bán tài sản rẻ), đó là lý do lý thuyết đánh đổi giới hạn mức vay.',
      '<b>Với nhà đầu tư</b>: cổ đông bên bị mua thường được hưởng phần bù; cổ đông bên mua hay bị thiệt khi trả quá cao vì tham vọng của ban điều hành. Đọc kỹ tỷ lệ hoán đổi, nguồn tiền (vay thêm bao nhiêu), cộng hưởng có số liệu hay chỉ là lời hứa. Tách một mảng thành công ty riêng có thể giúp thị trường định giá rõ hơn từng mảng.'],
    f: [['ΔCF_t = ΔDT + ΔCP tiết kiệm + ΔThuế + ΔVốn đầu tư', 'Dòng tiền cộng hưởng'], ['NPV_bên mua = ΔPV − (Giá trả − PV_B)', 'Trả bằng tiền'], ['P_AB = (PV_A + PV_B + ΔPV) / (n_A + N); Chi phí = N × P_AB − PV_B', 'Trả bằng N cổ phiếu mới']],
    ex: { label: 'A trị giá 200, B trị giá 50, cộng hưởng hiện giá 25; A trả 65 bằng tiền', run: () => E().ma.dealNpv({ va: 200, vb: 50, synergy: 25, cash: 65 }) },
    ex2: { label: 'Như trên nhưng A (1 triệu cổ phiếu) trả bằng 0,325 triệu cổ phiếu mới', run: () => E().ma.dealNpv({ va: 200, vb: 50, synergy: 25, newShares: 0.325, sharesA: 1 }) },
    mistakes: ['Nhầm chia công ty (công ty cũ chấm dứt) với tách công ty (công ty cũ vẫn tồn tại).', 'Tính chi phí thương vụ trả bằng cổ phiếu theo giá cổ phiếu trước công bố, bỏ qua phần cộng hưởng chia cho cổ đông bên bán.', 'Tin con số cộng hưởng trong tờ trình mà không có kế hoạch cụ thể.', 'Coi phá sản và giải thể là một.'],
    go: [['Hồ sơ doanh nghiệp', 'research', 'profile'], ['Định giá DCF (giá trị từng bên)', 'valuation', 'dcf'], ['Công cụ tính toán (NPV M&A)', 'tools', 'ma']],
    quiz: [
      { q: 'A trị giá 200, B trị giá 50, cộng hưởng hiện giá 25. A trả 65 bằng tiền. NPV của thương vụ với cổ đông A?', num: () => E().ma.dealNpv({ va: 200, vb: 50, synergy: 25, cash: 65 }).value, unit: '', tol: 0.01, why: 'Chi phí = 65 − 50 = 15 (phần bù); NPV = 25 − 15 = 10.' },
      { q: 'Cùng đề, A có 1 triệu cổ phiếu và trả bằng 0,325 triệu cổ phiếu mới. NPV với cổ đông A?', num: () => E().ma.dealNpv({ va: 200, vb: 50, synergy: 25, newShares: 0.325, sharesA: 1 }).value, unit: '', tol: 0.01, why: 'P_AB = 275 / 1,325 ≈ 207,55; chi phí = 0,325 × 207,55 − 50 ≈ 17,45; NPV ≈ 7,55. Trả cổ phiếu tốn hơn vì bên bán hưởng một phần cộng hưởng.' },
      { q: 'Cộng hưởng dự kiến (tỷ đồng): năm 1: 2,9; năm 2: 2,8; năm 3: 2,5; năm 4: 2,5; năm 5: 0,5; tỷ lệ chiết khấu 12,3%. Hiện giá cộng hưởng?', num: () => E().ma.synergyPV([2.9, 2.8, 2.5, 2.5, 0.5], 0.123).value, unit: 'tỷ', tol: 0.01, why: 'Chiết khấu từng năm rồi cộng lại ≈ 8,42 tỷ. Đây là mức tối đa bên mua có thể trả thêm trên giá trị bên bán mà không thiệt.' },
      { q: 'Công ty X chuyển mảng bán lẻ sang công ty mới Y, X vẫn hoạt động. Theo Luật Doanh nghiệp đây là…', o: ['Chia công ty', 'Tách công ty', 'Hợp nhất', 'Giải thể'], a: 1, why: 'Tách: công ty bị tách vẫn tồn tại. Chia: công ty bị chia chấm dứt.' },
      { q: 'Điểm khác nhau cốt lõi giữa giải thể và phá sản?', o: ['Không khác nhau', 'Giải thể khi vẫn trả được hết nợ; phá sản khi mất khả năng thanh toán và do Tòa án tuyên bố', 'Phá sản luôn tự nguyện', 'Giải thể do Tòa án quyết định'], a: 1, why: 'Luật Phục hồi, phá sản 2025 còn ưu tiên thủ tục phục hồi trước khi tuyên bố phá sản.' },
    ], refs: ['depamphilis', 'ldn', 'lphs', 'lck', 'damodaran', 'owner3'] });

  // ===================== HP5 =====================
  add({ id: 'l51', m: 'm5', t: 'Chi phí vốn: CAPM, beta và WACC', min: 35,
    goals: ['Tính Ke bằng CAPM (có phần bù rủi ro quốc gia)', 'Bỏ và tái đòn bẩy beta (Hamada)', 'Tính WACC theo giá trị thị trường'],
    body: ['<b>CAPM</b>: Ke = Rf + β × ERP (+ CRP). Rf: lợi suất trái phiếu chính phủ dài hạn; ERP: phần bù rủi ro thị trường; CRP: phần bù rủi ro quốc gia khi dùng ERP của thị trường phát triển. Damodaran công bố ERP/CRP từng quốc gia hằng năm.',
      'Beta cổ phiếu đo độ nhạy với thị trường và phụ thuộc đòn bẩy. Khi dùng beta ngành: <b>bỏ đòn bẩy</b> beta các doanh nghiệp so sánh rồi <b>tái đòn bẩy</b> theo cơ cấu vốn mục tiêu (Hamada).',
      '<b>WACC</b> = We × Ke + Wd × Kd × (1 − t), trọng số theo <b>giá trị thị trường</b> hoặc cơ cấu vốn mục tiêu. Lãi vay được khấu trừ thuế nên chi phí nợ sau thuế thấp hơn.',
      'WACC dùng để chiết khấu FCFF; Ke dùng để chiết khấu FCFE và cổ tức. Không dùng lẫn.'],
    f: [['Ke = Rf + β × ERP + CRP', 'CAPM'], ['βU = βL / [1 + (1 − t) × D/E]', 'Hamada — bỏ đòn bẩy'], ['βL = βU × [1 + (1 − t) × D/E]', 'Tái đòn bẩy'], ['WACC = We·Ke + Wd·Kd·(1 − t)', '']],
    ex: { label: 'Ke: Rf 3%, β 1,1, ERP 7,5%', run: () => E().valuation.capm(0.03, 1.1, 0.075, 0) },
    ex2: { label: 'WACC: Ke 11,25%, Kd 8%, thuế 20%, tỷ trọng nợ 30%', run: () => E().valuation.wacc(0.1125, 0.08, 0.2, 0.3) },
    mistakes: ['Dùng giá trị sổ sách của VCSH làm trọng số WACC.', 'Chiết khấu FCFF bằng Ke.', 'Dùng beta hồi quy của cổ phiếu thanh khoản thấp mà không kiểm tra.', 'Cộng CRP hai lần (đã có trong ERP nội địa).'],
    go: [['Định giá DCF – FCFF (nhập WACC)', 'valuation', 'dcf'], ['Phương pháp & ví dụ', 'valuation', 'guide']],
    quiz: [
      { q: 'Rf 3%, β 1,1, ERP 7,5%, không có CRP. Ke (%)?', num: () => E().valuation.capm(0.03, 1.1, 0.075, 0).value, unit: '%', tol: 0.02, why: '3% + 1,1 × 7,5% = 11,25%.' },
      { q: 'Ke 11,25%, Kd trước thuế 8%, thuế 20%, Wd 30%. WACC (%)?', num: () => E().valuation.wacc(0.1125, 0.08, 0.2, 0.3).value, unit: '%', tol: 0.02, why: '0,7 × 11,25% + 0,3 × 8% × 0,8 = 9,795%.' },
      { q: 'Beta có đòn bẩy 1,2, thuế 20%, D/E 0,5. Beta không đòn bẩy?', num: () => E().valuation.unleverBeta(1.2, 0.2, 0.5).value, unit: '', tol: 0.005, why: '1,2 / (1 + 0,8 × 0,5) = 0,857.' },
    ], refs: ['damodaran', 'mckinsey', 'sharpe', 'hamada', 'cfa'] });

  add({ id: 'l52', m: 'm5', t: 'Định giá DCF – FCFF', min: 40,
    goals: ['Tính FCFF từ EBIT', 'Tính giá trị cuối kỳ bằng tăng trưởng đều', 'Đi từ EV đến giá trị mỗi cổ phiếu'],
    body: ['<b>FCFF</b> = EBIT × (1 − t) + Khấu hao − CAPEX − ΔVốn lưu động: dòng tiền dành cho cả chủ nợ và cổ đông.',
      'Dự phóng 5–10 năm, sau đó tính <b>giá trị cuối kỳ (TV)</b> = FCFFₙ₊₁ / (WACC − g). g dài hạn không nên vượt tăng trưởng danh nghĩa dài hạn của nền kinh tế; TV thường chiếm phần lớn giá trị nên phải kiểm tra độ nhạy.',
      '<b>EV</b> = Σ PV(FCFF) + PV(TV). <b>Giá trị vốn chủ</b> = EV − Nợ vay + Tiền và tài sản ngoài hoạt động − Lợi ích CĐ không kiểm soát. Chia cho số cổ phiếu đang lưu hành (pha loãng).',
      'Nhất quán: tăng trưởng cao phải đi kèm tái đầu tư (CAPEX, vốn lưu động) tương xứng. Tăng trưởng mà không tái đầu tư là giả định phi thực tế.'],
    f: [['FCFF = EBIT(1 − t) + D&A − CAPEX − ΔNWC', ''], ['TV = FCFFₙ₊₁ / (WACC − g)', 'Gordon'], ['Equity = EV − Nợ vay + Tiền − CĐKKS', '']],
    ex: { label: 'EBIT 500, thuế 20%, khấu hao 100, CAPEX 150, ΔNWC 30 (tỷ đồng)', run: () => E().valuation.fcff(500, 0.2, 100, 150, 30) },
    mistakes: ['Trừ nợ hai lần (đã dùng FCFE lại trừ nợ).', 'g ≥ WACC (công thức Gordon vô nghĩa).', 'Quên cộng tiền mặt dư thừa hoặc quên trừ lợi ích CĐKKS.', 'Tăng trưởng cao nhưng CAPEX bằng khấu hao.'],
    go: [['Mô hình 3 BCTC', 'valuation', 'model'], ['DCF – FCFF', 'valuation', 'dcf']],
    quiz: [
      { q: 'EBIT 500, thuế 20%, khấu hao 100, CAPEX 150, ΔNWC 30. FCFF?', num: () => E().valuation.fcff(500, 0.2, 100, 150, 30).value, unit: 'tỷ', tol: 0.5, why: '500 × 0,8 + 100 − 150 − 30 = 320.' },
      { q: 'FCFF năm sau 330 tỷ, WACC 10%, g 4%. TV (tỷ đồng)?', num: () => E().valuation.gordon(330, 0.10, 0.04).value, unit: 'tỷ', tol: 1, why: '330 / (10% − 4%) = 5.500 tỷ.' },
      { q: 'EV 8.000 tỷ, nợ vay 2.000 tỷ, tiền 500 tỷ, CĐKKS 300 tỷ. Giá trị vốn chủ (tỷ)?', num: () => 8000 - 2000 + 500 - 300, unit: 'tỷ', tol: 0.5, why: '8.000 − 2.000 + 500 − 300 = 6.200 tỷ.' },
    ], refs: ['damodaran', 'mckinsey', 'cfa'] });

  add({ id: 'l53', m: 'm5', t: 'FCFE và mô hình chiết khấu cổ tức (DDM)', min: 30,
    goals: ['Tính FCFE và chiết khấu bằng Ke', 'Áp dụng Gordon và DDM nhiều giai đoạn', 'Biết khi nào dùng FCFE/DDM'],
    body: ['<b>FCFE</b> = FCFF − Lãi vay × (1 − t) + Vay ròng; hoặc LNST + Khấu hao − CAPEX − ΔNWC + Vay ròng. Chiết khấu bằng <b>Ke</b> để có thẳng giá trị vốn chủ.',
      '<b>Gordon</b>: P₀ = D₁ / (Ke − g), với D₁ là cổ tức năm tới (= D₀ × (1 + g)). Phù hợp doanh nghiệp trưởng thành, chi trả cổ tức ổn định.',
      '<b>DDM nhiều giai đoạn</b>: tăng trưởng cao giai đoạn đầu rồi giảm dần về g dài hạn.',
      'Với ngân hàng, dòng tiền tự do khó xác định (nợ là "nguyên liệu" kinh doanh), nên thường dùng FCFE/DDM, P/B hoặc thu nhập thặng dư.'],
    f: [['P₀ = D₁ / (Ke − g)', 'Gordon'], ['FCFE = FCFF − Lãi vay(1 − t) + Vay ròng', '']],
    ex: { label: 'D₁ = 1.500 đồng, Ke 12%, g 5%', run: () => E().valuation.gordon(1500, 0.12, 0.05) },
    mistakes: ['Dùng D₀ thay cho D₁ trong Gordon.', 'Chiết khấu FCFE bằng WACC.', 'Áp DDM cho doanh nghiệp không trả cổ tức tiền mặt.'],
    go: [['FCFE', 'valuation', 'fcfe'], ['DDM', 'valuation', 'ddm']],
    quiz: [
      { q: 'D₁ = 1.500 đồng, Ke 12%, g 5%. Giá trị cổ phiếu (đồng)?', num: () => E().valuation.gordon(1500, 0.12, 0.05).value, unit: 'đồng', tol: 1, why: '1.500 / (12% − 5%) ≈ 21.428,57 đồng.' },
      { q: 'D₀ = 2.000 đồng (vừa trả), g 4%, Ke 10%. Giá trị (đồng)?', num: () => E().valuation.gordon(2000 * 1.04, 0.10, 0.04).value, unit: 'đồng', tol: 1, why: 'D₁ = 2.000 × 1,04 = 2.080; P₀ = 2.080 / 6% ≈ 34.666,67.' },
      { q: 'Chiết khấu FCFE bằng lãi suất nào?', o: ['WACC', 'Ke', 'Kd', 'Lãi suất tiền gửi'], a: 1, why: 'FCFE là dòng tiền của cổ đông.' },
    ], refs: ['damodaran', 'cfa'] });

  add({ id: 'l54', m: 'm5', t: 'Định giá tương đối: P/E, P/B, EV/EBITDA', min: 30,
    goals: ['Dùng đúng bội số cho đúng loại doanh nghiệp', 'Chọn nhóm so sánh hợp lý', 'Tránh lỗi trộn giá trị vốn chủ với giá trị doanh nghiệp'],
    body: ['<b>P/E</b> = Giá / EPS (nên dùng EPS cốt lõi, 4 quý gần nhất hoặc dự phóng). <b>P/B</b> = Giá / Giá trị sổ sách mỗi cổ phiếu, hợp với ngân hàng, bảo hiểm. <b>EV/EBITDA</b> không bị ảnh hưởng bởi cơ cấu vốn và khấu hao, hợp để so sánh doanh nghiệp đòn bẩy khác nhau.',
      'Nguyên tắc nhất quán: tử số là giá trị <b>vốn chủ</b> (giá, vốn hóa) thì mẫu số là lợi ích của cổ đông (EPS, BVPS); tử số là <b>EV</b> thì mẫu số là lợi ích của toàn doanh nghiệp (EBITDA, EBIT, doanh thu).',
      'Nhóm so sánh: cùng ngành, quy mô, tăng trưởng, rủi ro tương tự. Bội số chênh lệch cần được giải thích bằng ROE, tăng trưởng, rủi ro.',
      'Định giá tương đối cho biết cổ phiếu đắt/rẻ <b>so với nhóm</b>, không phải so với giá trị nội tại; cả nhóm có thể cùng bị định giá cao.'],
    f: [['Giá trị/cp = EPS × P/E mục tiêu', ''], ['Equity = EBITDA × EV/EBITDA − Nợ ròng − CĐKKS', '']],
    ex: { label: 'EPS 3.000 đồng × P/E mục tiêu 12', run: () => E().valuation.multipleValue('pe', 3000, 12) },
    mistakes: ['Dùng EV/LNST hoặc P/EBITDA (không nhất quán).', 'So sánh P/E với nhóm khác ngành.', 'Dùng EPS có lợi nhuận bất thường.'],
    go: [['Bội số', 'valuation', 'mult'], ['So sánh cùng ngành', 'research', 'peers'], ['Lọc cổ phiếu', 'screener', null]],
    quiz: [
      { q: 'EPS 3.000 đồng, P/E mục tiêu 12. Giá trị (đồng/cp)?', num: () => E().valuation.multipleValue('pe', 3000, 12).value, unit: 'đồng', tol: 1, why: '3.000 × 12 = 36.000.' },
      { q: 'EV/EBITDA đi với cặp nào là nhất quán?', o: ['Vốn hóa / EBITDA', 'EV / EBITDA', 'EV / LNST', 'Giá / EBITDA mỗi cổ phiếu'], a: 1, why: 'EBITDA là lợi ích của toàn doanh nghiệp nên tử số phải là EV.' },
      { q: 'Bội số nào thường dùng cho ngân hàng?', o: ['EV/EBITDA', 'P/B', 'EV/Doanh thu', 'P/FCFF'], a: 1, why: 'Tài sản ngân hàng chủ yếu là tài sản tài chính; P/B gắn với ROE.' },
    ], refs: ['damodaran', 'mckinsey', 'cfa'] });

  add({ id: 'l55', m: 'm5', t: 'Kịch bản, độ nhạy và biên an toàn', min: 25,
    goals: ['Trình bày giá trị bằng khoảng, không phải một con số', 'Xây kịch bản cơ sở – tích cực – tiêu cực', 'Tính biên an toàn'],
    body: ['Giá trị nội tại là ước tính có điều kiện. Thể hiện bằng <b>bảng độ nhạy</b> (WACC × g) và <b>kịch bản</b>, mỗi kịch bản có giả định rõ ràng và lý do.',
      '<b>Reverse DCF</b>: từ giá thị trường suy ngược giả định tăng trưởng mà thị trường đang kỳ vọng, rồi hỏi: giả định đó có hợp lý không?',
      '<b>Biên an toàn</b> (Graham) = (Giá trị nội tại − Giá) / Giá trị nội tại: khoảng đệm cho sai số dự phóng. Biên an toàn cần lớn hơn khi doanh nghiệp rủi ro hoặc dự phóng kém chắc chắn.',
      'Kết hợp nhiều phương pháp bằng biểu đồ <b>football field</b>; không lấy trung bình máy móc các phương pháp không phù hợp.'],
    f: [['MoS = (IV − P) / IV', 'Biên an toàn'], ['Giá trị kỳ vọng = Σ xác suất × giá trị kịch bản', '']],
    ex: { label: 'Giá trị nội tại 30.000, giá thị trường 24.000', run: () => E().valuation.marginOfSafety(30000, 24000) },
    mistakes: ['Trình bày giá mục tiêu như con số chắc chắn.', 'Kịch bản tiêu cực chỉ giảm 5% so với cơ sở.', 'Gán xác suất kịch bản không có cơ sở.'],
    go: [['Kịch bản · Độ nhạy · Reverse DCF', 'valuation', 'scen'], ['Tổng hợp · Football Field', 'valuation', 'summary']],
    quiz: [
      { q: 'Giá trị nội tại 30.000, giá 24.000. Biên an toàn (%)?', num: () => E().valuation.marginOfSafety(30000, 24000).value, unit: '%', tol: 0.05, why: '(30.000 − 24.000)/30.000 = 20%.' },
      { q: 'Kịch bản: cơ sở 30.000 (60%), tích cực 38.000 (20%), tiêu cực 20.000 (20%). Giá trị kỳ vọng (đồng)?', num: () => 0.6 * 30000 + 0.2 * 38000 + 0.2 * 20000, unit: 'đồng', tol: 1, why: '18.000 + 7.600 + 4.000 = 29.600.' },
    ], refs: ['graham', 'intelligent', 'damodaran'] });

  add({ id: 'l59', m: 'm5', t: 'Dự báo báo cáo tài chính và kế hoạch tài chính', min: 35,
    goals: ['Dự báo kết quả kinh doanh theo tỷ lệ phần trăm doanh thu', 'Lập bảng cân đối dự kiến từ các chỉ tiêu tài chính đặc trưng', 'Tính nhu cầu vốn bổ sung (AFN) và lập kế hoạch dòng tiền'],
    body: ['<b>Kế hoạch tài chính</b> trả lời: năm tới doanh nghiệp cần bao nhiêu tài sản để đạt doanh thu mục tiêu, tiền lấy từ đâu, và có tháng nào thiếu tiền không. Với nhà đầu tư, dự báo BCTC chính là bước đầu tiên của định giá DCF: mọi dòng tiền tự do đều suy ra từ doanh thu, biên lợi nhuận và nhu cầu vốn dự báo.',
      '<b>Báo cáo kết quả kinh doanh dự kiến</b>: bắt đầu từ dự báo doanh thu (sản lượng × giá, hoặc tăng trưởng có cơ sở), rồi lấy các khoản chi phí theo <b>tỷ lệ % trên doanh thu</b> bình quân vài năm gần đây (giá vốn, chi phí bán hàng, quản lý); chi phí lãi vay tính theo dư nợ vay × lãi suất; thuế theo thuế suất hiệu dụng. Khoản nào không tỷ lệ với doanh thu (khấu hao theo tài sản cố định, chi phí lãi) thì dự báo riêng.',
      '<b>Bảng cân đối dự kiến theo chỉ tiêu đặc trưng</b>: chọn các tỷ số mục tiêu hoặc trung bình ngành (vòng quay tổng tài sản, hệ số nợ, tỷ trọng nợ ngắn hạn, hệ số thanh toán hiện hành và tức thì, kỳ thu tiền) rồi suy ra từng khoản mục: tổng tài sản = doanh thu / vòng quay; nợ = tổng tài sản × hệ số nợ; tài sản ngắn hạn = nợ ngắn hạn × hệ số thanh toán hiện hành; tiền = nợ ngắn hạn × hệ số tức thì; phải thu = doanh thu × kỳ thu tiền / 360; hàng tồn kho và tài sản dài hạn là phần còn lại. Nếu một khoản ra âm, các tỷ số mục tiêu đang mâu thuẫn nhau.',
      '<b>Nhu cầu vốn bổ sung (AFN)</b> theo phương pháp % doanh thu: tài sản tăng theo doanh thu, một phần được tài trợ tự động bởi <b>nợ phát sinh tự nhiên</b> (phải trả người bán, chi phí phải trả, thuế phải nộp) và phần <b>lợi nhuận giữ lại</b>; phần thiếu phải vay hoặc phát hành. Khi còn công suất thừa thì tài sản cố định chưa cần tăng, AFN nhỏ hơn. Chọn vay hay phát hành dựa vào giới hạn hệ số nợ và khả năng trả lãi (bài đòn bẩy, EBIT – EPS).',
      '<b>Kế hoạch dòng tiền (ngân sách tiền mặt)</b> lập theo tháng hoặc quý: tồn đầu kỳ + tiền thu − tiền chi = tồn cuối kỳ, so với <b>số dư tối thiểu</b> cần giữ. Kỳ thiếu thì chuẩn bị hạn mức vay ngắn hạn hoặc đẩy nhanh thu nợ; kỳ dư thì gửi kỳ hạn ngắn hoặc trả bớt nợ. Một cách lập thận trọng thường dùng là tính chi cao hơn dự kiến (thêm khoảng 10–20%) và chỉ tính phần lớn, không phải toàn bộ, số tiền dự kiến thu được.',
      '<b>Kiểm tra độ hợp lý</b>: doanh thu tăng nhanh hơn tăng trưởng bền vững g = ROE × tỷ lệ giữ lại (bài Lợi suất) thì gần như chắc chắn cần vốn bên ngoài; so kế hoạch của doanh nghiệp (Nghị quyết ĐHĐCĐ) với lịch sử hoàn thành kế hoạch các năm trước.'],
    f: [['Khoản mục KQKD dự kiến = Tỷ lệ % doanh thu × Doanh thu dự kiến', 'Áp dụng cho chi phí biến đổi theo doanh thu'], ['Tổng TS = Doanh thu / Vòng quay TS; Phải thu = Doanh thu × Kỳ thu tiền / 360', 'Bảng cân đối theo chỉ tiêu đặc trưng'], ['AFN = (A*/S₀) × ΔS − (L*/S₀) × ΔS − m × S₁ × (1 − d)', 'A*: tài sản tăng theo doanh thu; L*: nợ phát sinh tự động; m: biên lợi nhuận ròng; d: tỷ lệ chi trả cổ tức'], ['Tồn cuối = Tồn đầu + Thu − Chi; Dư (thiếu) = Tồn cuối − Số dư tối thiểu', 'Kế hoạch dòng tiền']],
    ex: { label: 'Doanh thu dự kiến 30 tỷ; vòng quay TS 2; hệ số nợ 0,45; nợ ngắn hạn 40% tổng nợ; thanh toán hiện hành 3; tức thì 0,6; kỳ thu tiền 20 ngày', run: () => E().plan.ratioBS({ sales: 30, assetTurn: 2, debtRatio: 0.45, stDebtShare: 0.4, currentRatio: 3, cashRatio: 0.6, dso: 20 }) },
    ex2: { label: 'Doanh thu 1.000 → 1.200 tỷ; tài sản tăng theo doanh thu 800; nợ phát sinh tự động 100; biên lợi nhuận 5%; chi trả cổ tức 40%', run: () => E().plan.afn({ s0: 1000, s1: 1200, assets: 800, spontLiab: 100, margin: 0.05, payout: 0.4 }) },
    mistakes: ['Cho mọi khoản mục tăng cùng tỷ lệ doanh thu, kể cả khấu hao và lãi vay.', 'Dự báo doanh thu tăng mạnh nhưng không tính vốn lưu động và tài sản cần thêm.', 'Lập kế hoạch dòng tiền theo năm, bỏ qua tháng thiếu tiền do mùa vụ.', 'Chép kế hoạch lợi nhuận của doanh nghiệp làm dự báo mà không kiểm tra lịch sử hoàn thành kế hoạch.'],
    go: [['Mô hình 3 báo cáo tài chính', 'valuation', 'model'], ['Định giá DCF – FCFF', 'valuation', 'dcf'], ['Công cụ tính toán (AFN, BCĐKT dự kiến)', 'tools', 'afn']],
    quiz: [
      { q: 'Theo ví dụ (doanh thu 30 tỷ; vòng quay TS 2; hệ số nợ 0,45; nợ NH 40% tổng nợ; thanh toán hiện hành 3; tức thì 0,6; kỳ thu tiền 20 ngày, năm 360 ngày): hàng tồn kho dự kiến (tỷ)?', num: () => E().plan.ratioBS({ sales: 30, assetTurn: 2, debtRatio: 0.45, stDebtShare: 0.4, currentRatio: 3, cashRatio: 0.6, dso: 20 }).intermediates.inventory, unit: 'tỷ', tol: 0.01, why: 'TS 15; nợ 6,75; nợ NH 2,7; TSNH 8,1; tiền 1,62; phải thu 30 × 20/360 ≈ 1,667; tồn kho = 8,1 − 1,62 − 1,667 ≈ 4,813.' },
      { q: 'Doanh thu 1.000 → 1.200 tỷ; tài sản tăng theo doanh thu 800; nợ phát sinh tự động 100; biên lợi nhuận 5%; chi trả cổ tức 40%. AFN (tỷ)?', num: () => E().plan.afn({ s0: 1000, s1: 1200, assets: 800, spontLiab: 100, margin: 0.05, payout: 0.4 }).value, unit: 'tỷ', tol: 0.01, why: 'Tài sản +160; nợ tự động +20; lợi nhuận giữ lại 5% × 1.200 × 60% = 36; AFN = 160 − 20 − 36 = 104.' },
      { q: 'Tồn đầu 100; tháng 1 thu 500, chi 450; tháng 2 thu 300, chi 480; số dư tối thiểu 50. Cuối tháng 2 dư (+) hay thiếu (−) bao nhiêu?', num: () => E().plan.cashBudget({ open: 100, inflows: [500, 300], outflows: [450, 480], minCash: 50 }).value, unit: '', tol: 0.01, why: 'Tháng 1: 150; tháng 2: 150 − 180 = −30; so với tối thiểu 50 → thiếu 80, cần vay hoặc thu nợ sớm.' },
      { q: 'Vì sao doanh nghiệp tăng trưởng nhanh vẫn có thể thiếu tiền dù đang có lãi?', o: ['Vì lợi nhuận luôn bằng tiền', 'Vì tài sản (phải thu, hàng tồn kho, máy móc) phải tăng trước khi tiền thu về, lợi nhuận giữ lại không đủ bù', 'Vì thuế tăng', 'Không thể xảy ra'], a: 1, why: 'Đây chính là nhu cầu vốn bổ sung (AFN) dương.' },
    ], refs: ['brigham', 'palepu', 'cfa', 'owner3'] });

  // ===================== HP6 =====================
  add({ id: 'l56', m: 'm5', t: 'Cơ cấu vốn, chính sách cổ tức và sự kiện doanh nghiệp', min: 35,
    goals: ['Hiểu Modigliani – Miller, lý thuyết đánh đổi và trật tự phân hạng', 'Đọc chính sách cổ tức: tiền, cổ phiếu, chia tách, mua lại', 'Tính giá tham chiếu điều chỉnh ngày giao dịch không hưởng quyền'],
    updated: 'Nguyên tắc điều chỉnh giá đối chiếu tháng 12/2026 với cách Sở GDCK công bố giá tham chiếu ngày không hưởng quyền; công thức chính thức và cách làm tròn nằm trong Quy chế giao dịch của Sở: kiểm tra bản hiện hành.',
    body: ['<b>Modigliani – Miller (1958)</b>: trong thị trường hoàn hảo (không thuế, không chi phí phá sản, thông tin như nhau), giá trị doanh nghiệp <b>không phụ thuộc</b> cơ cấu vốn; vay thêm chỉ làm chi phí vốn chủ sở hữu tăng đúng bằng phần lợi ích của nợ rẻ. Khi có <b>thuế thu nhập doanh nghiệp (1963)</b>, lãi vay được trừ trước thuế tạo ra <b>lá chắn thuế</b>: V<sub>L</sub> = V<sub>U</sub> + t × D.',
      '<b>Lý thuyết đánh đổi</b>: vay thêm được lợi lá chắn thuế nhưng tăng chi phí kiệt quệ tài chính (khó vay, mất khách hàng, bán tài sản rẻ) và chi phí đại diện, nên có một tỷ lệ nợ hợp lý. <b>Trật tự phân hạng</b> (Myers – Majluf, 1984): doanh nghiệp ưu tiên lợi nhuận giữ lại, rồi đến vay nợ, cuối cùng mới phát hành cổ phiếu, vì ban điều hành biết nhiều hơn nhà đầu tư; phát hành cổ phiếu mới vì vậy thường bị thị trường đọc là tín hiệu "giá đang cao".',
      '<b>Chính sách cổ tức</b>: theo Miller – Modigliani (1961), trong thị trường hoàn hảo cổ tức không làm thay đổi giá trị; ngoài đời, cổ tức chịu ảnh hưởng của <b>thuế</b> (cổ tức tiền chịu thuế TNCN 5%), <b>tín hiệu</b> (tăng cổ tức ổn định cho thấy ban điều hành tự tin về dòng tiền; Lintner 1956 thấy doanh nghiệp làm "mượt" cổ tức) và <b>nhóm cổ đông</b> (người cần thu nhập đều đặn chọn cổ phiếu trả cổ tức cao).',
      '<b>Cổ tức bằng cổ phiếu, cổ phiếu thưởng, chia tách</b> chỉ làm tăng số cổ phiếu, không tạo thêm tài sản: giá trị mỗi cổ đông nắm giữ <b>không đổi</b>, giá được điều chỉnh giảm tương ứng. Ở Việt Nam, nhiều doanh nghiệp trả cổ tức bằng cổ phiếu thay cho tiền: lợi nhuận trên mỗi cổ phiếu (EPS) bị pha loãng nếu vốn tăng thêm không sinh lời tương xứng. <b>Mua lại cổ phiếu</b> (cổ phiếu quỹ) trả tiền cho người bán, giảm số cổ phiếu lưu hành, làm tăng EPS của người còn lại.',
      '<b>Chính sách cổ tức thặng dư</b>: doanh nghiệp ưu tiên giữ lại lợi nhuận cho các dự án có NPV dương theo cơ cấu vốn mục tiêu, phần còn thừa mới chia: Cổ tức = LNST − tỷ trọng vốn chủ mục tiêu × vốn đầu tư. Làm cứng nhắc thì cổ tức nhảy theo nhu cầu đầu tư từng năm, nên thực tế hay kết hợp với một mức cổ tức ổn định. <b>Mua lại cổ phiếu hay trả cổ tức tiền?</b> Trong thị trường hoàn hảo, hai cách đem lại cùng một giá trị cho cổ đông: trả cổ tức thì giá cổ phiếu giảm đúng bằng cổ tức, số cổ phiếu giữ nguyên; mua lại thì giá giữ nguyên, số cổ phiếu giảm nên EPS tăng. EPS tăng sau mua lại vì vậy không có nghĩa cổ đông giàu hơn; khác biệt thực tế đến từ thuế, tín hiệu và việc mua ở giá cao hay thấp so với giá trị nội tại.',
      '<b>Giá tham chiếu ngày giao dịch không hưởng quyền</b>: nguyên tắc là tổng giá trị của cổ đông không đổi ngay trước và sau quyền. Lấy giá trị trước quyền, trừ tiền doanh nghiệp chi ra (cổ tức tiền), cộng tiền cổ đông góp thêm (mua cổ phiếu phát hành thêm), chia cho số cổ phiếu sau quyền. Nếu giá phát hành quyền mua cao hơn giá thị trường thì Sở không điều chỉnh cho phần này. Vì vậy biểu đồ giá chưa điều chỉnh có các "bước rơi" không phải lỗ thật.',
      '<b>Mua bán và sáp nhập (M&A), tái cấu trúc</b>: cổ đông bên bị mua thường được trả <b>phần bù kiểm soát</b> trên thị giá; cổ đông bên mua chỉ có lợi khi <b>giá trị cộng hưởng</b> lớn hơn phần bù đã trả. Theo dõi chào mua công khai (bài UPCoM – OTC), tỷ lệ hoán đổi cổ phiếu và nguồn tiền của bên mua.'],
    f: [['V_L = V_U + t × D', 'Modigliani – Miller có thuế (nợ vĩnh viễn)'], ['r_E = r₀ + (r₀ − r_D)(1 − t) × D/E', 'Chi phí vốn chủ sở hữu tăng theo đòn bẩy'], ['P_đc = (P − D + PR × I₁) / (1 + I₁ + I₂)', 'P: giá đóng cửa trước ngày không hưởng quyền; D: cổ tức tiền/cp; PR, I₁: giá và tỷ lệ quyền mua; I₂: tỷ lệ cổ phiếu thưởng/cổ tức cổ phiếu']],
    ex: { label: 'Giá 30.000 đ; cổ tức tiền 1.000 đ/cp; quyền mua tỷ lệ 10:3 giá 10.000 đ; cổ phiếu thưởng 20%', run: () => E().corp.exRights({ price: 30000, cash: 1000, rightsPrice: 10000, rightsRatio: 0.3, bonusRatio: 0.2 }) },
    ex2: { label: 'Modigliani – Miller có thuế: V_U 1.000 tỷ, nợ 400 tỷ, thuế 20%, r₀ 12%, r_D 8%', run: () => E().corp.mmTax({ vu: 1000, tax: 0.2, debt: 400, r0: 0.12, rd: 0.08 }) },
    mistakes: ['Thấy giá giảm ngày không hưởng quyền rồi nghĩ mình bị lỗ (tài sản chỉ chuyển từ giá sang cổ phiếu, tiền).', 'Coi cổ tức bằng cổ phiếu là "được thêm tiền".', 'Tính lợi suất dài hạn bằng giá chưa điều chỉnh.', 'Kết luận vay càng nhiều càng tốt vì lá chắn thuế, bỏ qua chi phí kiệt quệ tài chính.', 'Quên rằng cổ tức tiền bị khấu trừ thuế 5% trước khi về tài khoản.'],
    go: [['Công cụ tính toán', 'tools', null], ['WACC trong định giá DCF', 'valuation', 'dcf'], ['Phân tích cơ bản', 'research', 'fa']],
    quiz: [
      { q: 'Cổ phiếu đóng cửa 30.000 đ trước ngày không hưởng quyền nhận cổ phiếu thưởng tỷ lệ 5:1 (I₂ = 0,2), không có quyền khác. Giá tham chiếu điều chỉnh (đồng)?', num: () => E().corp.exRights({ price: 30000, bonusRatio: 0.2 }).value, unit: 'đồng', tol: 1, why: '30.000 / 1,2 = 25.000 đ. Người có 100 cp trước (3 triệu) có 120 cp sau (vẫn 3 triệu).' },
      { q: 'Theo ví dụ trên (giá 30.000; cổ tức tiền 1.000; mua 10:3 giá 10.000; thưởng 20%): giá tham chiếu điều chỉnh (đồng)?', num: () => E().corp.exRights({ price: 30000, cash: 1000, rightsPrice: 10000, rightsRatio: 0.3, bonusRatio: 0.2 }).value, unit: 'đồng', tol: 1, why: '(30.000 − 1.000 + 10.000 × 0,3) / (1 + 0,3 + 0,2) = 32.000 / 1,5 ≈ 21.333 đ.' },
      { q: 'V_U 1.000 tỷ, nợ 400 tỷ, thuế 20%, r₀ 12%, r_D 8%. Chi phí vốn chủ sở hữu r_E (%)?', num: () => E().corp.mmTax({ vu: 1000, tax: 0.2, debt: 400, r0: 0.12, rd: 0.08 }).intermediates.rE, unit: '%', tol: 0.02, why: 'V_L = 1.080, E = 680; r_E = 12% + 4% × 0,8 × 400/680 ≈ 13,88%.' },
      { q: 'Doanh nghiệp tăng vốn bằng phát hành cổ phiếu ra công chúng thay vì vay ngân hàng dù đang có lãi. Theo lý thuyết trật tự phân hạng, thị trường thường đọc đây là tín hiệu…', o: ['Ban điều hành nghĩ cổ phiếu đang bị định giá cao', 'Doanh nghiệp sắp phá sản', 'Cổ tức sẽ tăng gấp đôi', 'Không mang thông tin gì'], a: 0, why: 'Người trong cuộc chọn phát hành cổ phiếu khi giá có lợi cho họ; vì vậy giá thường giảm khi công bố.' },
      { q: 'Vốn chủ 507.000, 14.000 cổ phiếu (giá bằng giá trị sổ sách), LNST 98.000. Dùng 22.400 mua lại cổ phiếu thay vì trả cổ tức 1,6/cp. EPS sau mua lại?', num: () => E().corp.buyback({ equity: 507000, shares: 14000, earnings: 98000, amount: 22400 }).value, unit: '', tol: 0.005, why: 'Giá ≈ 36,21; mua ≈ 619 cp; EPS = 98.000 / 13.381 ≈ 7,32 (trước là 7). Nếu trả cổ tức: giá còn ≈ 34,61 + 1,6 tiền mặt — tài sản cổ đông như nhau.' },
      { q: 'LNST 100 tỷ, dự án cần 120 tỷ, tỷ trọng vốn chủ mục tiêu 60%. Cổ tức theo chính sách thặng dư (tỷ)?', num: () => E().corp.residualDividend({ earnings: 100, capex: 120, equityWeight: 0.6 }).value, unit: 'tỷ', tol: 0.01, why: 'Vốn chủ cần 60% × 120 = 72; cổ tức = 100 − 72 = 28 tỷ.' },
      { q: 'Chia tách cổ phiếu 1 thành 2 làm thay đổi điều gì?', o: ['Tổng giá trị cổ đông nắm giữ tăng gấp đôi', 'Số cổ phiếu gấp đôi, giá mỗi cổ phiếu giảm khoảng một nửa, tổng giá trị không đổi', 'Vốn chủ sở hữu tăng', 'EPS tăng gấp đôi'], a: 1, why: 'Chỉ chia nhỏ đơn vị; có thể tăng thanh khoản nhưng không tạo giá trị.' },
    ], refs: ['mm', 'myers', 'lintner', 'damodaran', 'brigham', 'hose', 'pit', 'owner2', 'owner3'] });

  add({ id: 'l58', m: 'm5', t: 'Điểm hòa vốn, đòn bẩy kinh doanh – tài chính và lựa chọn nguồn vốn (EBIT – EPS)', min: 35,
    goals: ['Tính sản lượng hòa vốn trước và sau lãi vay', 'Tính và diễn giải độ bẩy kinh doanh (DOL), tài chính (DFL), tổng hợp (DTL)', 'So sánh phương án vay nợ và phát hành cổ phiếu bằng điểm bàng quan EBIT – EPS'],
    body: ['<b>Chi phí cố định là đòn bẩy</b>. Khấu hao, lương bộ máy, thuê nhà xưởng không đổi theo sản lượng; khi doanh thu tăng, mỗi sản phẩm bán thêm chỉ phải gánh chi phí biến đổi, nên lợi nhuận hoạt động (EBIT) tăng nhanh hơn doanh thu. Chiều ngược lại cũng đúng: doanh thu giảm thì EBIT giảm nhanh hơn. <b>Điểm hòa vốn</b> là sản lượng làm EBIT bằng 0: Q = F / (p − v), trong đó p − v là <b>lãi góp</b> mỗi sản phẩm. Tính thêm lãi vay vào chi phí cố định ta có hòa vốn sau lãi vay (lợi nhuận trước thuế bằng 0).',
      '<b>Độ bẩy kinh doanh (DOL)</b> cho biết 1% thay đổi sản lượng làm EBIT thay đổi bao nhiêu %: DOL = Q(p − v) / [Q(p − v) − F]. Càng gần điểm hòa vốn, DOL càng lớn; càng xa thì DOL giảm dần về 1. Ngành nặng tài sản cố định (thép, xi măng, hàng không, hạ tầng viễn thông) thường có DOL cao nên lợi nhuận dao động mạnh theo chu kỳ.',
      '<b>Độ bẩy tài chính (DFL)</b> cho biết 1% thay đổi EBIT làm EPS (hoặc ROE) thay đổi bao nhiêu %: DFL = EBIT / (EBIT − lãi vay) (nếu có cổ tức ưu đãi thì trừ thêm cổ tức ưu đãi quy về trước thuế). <b>Độ bẩy tổng hợp</b> DTL = DOL × DFL nối thẳng sản lượng với EPS. Hai đòn bẩy nhân với nhau: doanh nghiệp đã có DOL cao thì càng nên thận trọng khi vay nhiều.',
      '<b>Điểm bàng quan EBIT – EPS</b>: khi cần vốn, so sánh phương án phát hành cổ phiếu (thêm cổ phiếu, không thêm lãi) với phương án vay (thêm lãi, giữ nguyên số cổ phiếu). Giải phương trình EPS hai phương án bằng nhau để có EBIT*. Nếu EBIT dự kiến <b>cao hơn</b> EBIT* một cách chắc chắn, vay cho EPS cao hơn; nếu thấp hơn hoặc dao động mạnh quanh EBIT*, phát hành cổ phiếu an toàn hơn. Lưu ý: EPS cao hơn chưa chắc giá trị cao hơn (bài Cơ cấu vốn: Modigliani – Miller); còn phải xét hệ số nợ, khả năng trả lãi (ICR) và chi phí kiệt quệ tài chính.',
      '<b>Áp dụng khi phân tích cổ phiếu</b>: BCTC không tách sẵn chi phí cố định và biến đổi. Có thể ước lượng thô từ thuyết minh "chi phí sản xuất kinh doanh theo yếu tố" (khấu hao, nhân công gần cố định; nguyên vật liệu gần biến đổi), hoặc so sánh %Δ EBIT với %Δ doanh thu qua nhiều năm. Nếu EBIT tăng 30% khi doanh thu chỉ tăng 10%, doanh nghiệp đang hưởng đòn bẩy kinh doanh khoảng 3 lần — và sẽ chịu giảm mạnh tương tự khi doanh thu đi xuống.'],
    f: [['Q_hv = F / (p − v); sau lãi vay: (F + I) / (p − v)', 'p: giá bán; v: chi phí biến đổi đơn vị; F: chi phí cố định (chưa gồm lãi vay)'], ['DOL = Q(p − v) / [Q(p − v) − F] = %ΔEBIT / %ΔQ', ''], ['DFL = EBIT / (EBIT − I − PD/(1 − t)) = %ΔEPS / %ΔEBIT', ''], ['DTL = DOL × DFL', ''], ['[(EBIT* − I₁)(1 − t) − PD₁]/N₁ = [(EBIT* − I₂)(1 − t) − PD₂]/N₂', 'Điểm bàng quan giữa hai phương án tài trợ']],
    ex: { label: 'Bán 70.000 sp, giá 1.000 đ, chi phí biến đổi 300 đ/sp, chi phí cố định 29 triệu, lãi vay 10 triệu', run: () => E().lev.leverage({ qty: 70000, price: 1000, varCost: 300, fixed: 29e6, interest: 10e6 }) },
    ex2: { label: 'Cần vốn: PA1 phát hành để có 300.000 cp, không vay; PA2 giữ 200.000 cp, vay với lãi 600.000/năm; thuế 40%; EBIT dự kiến 2,7 triệu', run: () => E().lev.ebitEps({ i1: 0, n1: 300000, i2: 600000, n2: 200000, tax: 0.4, ebit: 2700000 }) },
    mistakes: ['Tính DOL tại một mức sản lượng rồi dùng cho mọi mức sản lượng (DOL đổi khi Q đổi).', 'Kết luận "vay nợ tốt hơn" chỉ vì EPS cao hơn ở một mức EBIT, bỏ qua rủi ro khi EBIT giảm.', 'Đưa lãi vay vào chi phí cố định khi tính DOL (lãi vay thuộc đòn bẩy tài chính).', 'Quên rằng gần điểm hòa vốn một biến động nhỏ của doanh thu có thể làm lợi nhuận đổi dấu.'],
    go: [['Công cụ tính toán (đòn bẩy, EBIT – EPS)', 'tools', 'lev'], ['Thanh khoản và đòn bẩy trên BCTC', 'research', 'fa'], ['Bài tập trên BCTC của bạn', 'learn', 'ex']],
    quiz: [
      { q: 'Giá bán 200 đ/sp, chi phí biến đổi 160 đ/sp, chi phí cố định 600.000 đ. Sản lượng hòa vốn (sp)?', num: () => E().lev.breakeven({ fixed: 600000, price: 200, varCost: 160 }).value, unit: 'sp', tol: 1, why: 'Lãi góp 40 đ/sp; 600.000 / 40 = 15.000 sp.' },
      { q: 'Cùng đề, doanh nghiệp đang bán 25.000 sp. Nếu sản lượng tăng 30%, EBIT tăng bao nhiêu %?', num: () => E().lev.leverage({ qty: 25000, price: 200, varCost: 160, fixed: 600000 }).intermediates.dol * 0.3, unit: '%', tol: 0.1, why: 'DOL = 1.000.000 / 400.000 = 2,5; EBIT tăng 2,5 × 30% = 75% (từ 400.000 lên 700.000).' },
      { q: 'Chi phí cố định 310, lãi vay 90, giá 2, chi phí biến đổi 1,5; bán 1.500 sp. Độ bẩy tổng hợp DTL?', num: () => E().lev.leverage({ qty: 1500, price: 2, varCost: 1.5, fixed: 310, interest: 90 }).value, unit: 'lần', tol: 0.01, why: 'Lãi góp 750; EBIT 440; DOL = 750/440 ≈ 1,70; DFL = 440/350 ≈ 1,26; DTL = 750/350 ≈ 2,14.' },
      { q: 'PA1: 300.000 cp, không vay; PA2: 200.000 cp, lãi vay 600.000; thuế 40%. EBIT tại điểm bàng quan?', num: () => E().lev.ebitEps({ i1: 0, n1: 300000, i2: 600000, n2: 200000, tax: 0.4 }).value, unit: '', tol: 1, why: 'EBIT × 0,6 / 300.000 = (EBIT − 600.000) × 0,6 / 200.000 → EBIT* = 1.800.000 (EPS hai phương án cùng 3,6).' },
      { q: 'EBIT dự kiến 2,7 triệu, cao hơn hẳn EBIT* 1,8 triệu nhưng ngành rất chu kỳ. Nhận định hợp lý?', o: ['Chắc chắn chọn vay vì EPS cao hơn', 'Vay cho EPS cao hơn (6,3 so với 5,4) nhưng cần kiểm tra khả năng EBIT rơi dưới 1,8 triệu và khả năng trả lãi trước khi chọn', 'Luôn phát hành cổ phiếu', 'EBIT không liên quan tới lựa chọn'], a: 1, why: 'Phân tích EBIT – EPS chỉ là một đầu vào; rủi ro dao động EBIT và chi phí kiệt quệ quyết định mức vay hợp lý.' },
    ], refs: ['brigham', 'mm', 'damodaran', 'owner3'] });

  add({ id: 'l57', m: 'm5', t: 'Định giá doanh nghiệp khởi nghiệp và chưa niêm yết', min: 30,
    goals: ['Phân biệt định giá pre-money và post-money', 'Dùng phương pháp quỹ đầu tư mạo hiểm (VC method)', 'Hiểu nguồn vốn theo giai đoạn và cách thoái vốn'],
    body: ['Doanh nghiệp khởi nghiệp thường chưa có lợi nhuận, dòng tiền âm và rủi ro thất bại cao, nên DCF thông thường rất khó áp dụng. Vốn đi theo <b>giai đoạn</b>: vốn tự có, gia đình và bạn bè → <b>nhà đầu tư thiên thần</b> → <b>quỹ đầu tư mạo hiểm (VC)</b> qua các vòng hạt giống, Series A, B… → quỹ đầu tư tư nhân (PE) → thoái vốn qua <b>IPO</b>, bán cho nhà đầu tư chiến lược (M&A) hoặc mua lại cổ phần.',
      '<b>Tiền đầu tư = Tỷ lệ sở hữu × Định giá sau đầu tư</b>. Định giá <b>post-money</b> = I / F; định giá <b>pre-money</b> = post-money − I. Ví dụ: góp 0,5 triệu USD để nhận 20% cổ phần nghĩa là post-money 2,5 triệu, pre-money 2 triệu. Đàm phán thực chất xoay quanh pre-money.',
      '<b>Phương pháp VC</b>: ước tính giá trị doanh nghiệp lúc thoái vốn (thường bằng bội số P/E hoặc EV/doanh thu của doanh nghiệp tương tự), chiết khấu về hiện tại bằng <b>tỷ suất sinh lời mục tiêu</b> rất cao (thường 30–70%/năm ở giai đoạn sớm) để bù cho xác suất thất bại, rồi suy ra tỷ lệ sở hữu cần nhận. Nếu dự kiến còn các vòng gọi vốn sau làm pha loãng, nhà đầu tư đòi tỷ lệ lớn hơn ngay từ đầu (chia cho <b>tỷ lệ giữ lại</b>).',
      'Với nhà đầu tư cá nhân: cổ phần doanh nghiệp chưa niêm yết, kể cả mời chào qua mạng, <b>khó bán lại</b> (thiếu thanh khoản) và thông tin hạn chế. Cổ phiếu ưu đãi của quỹ VC thường kèm điều khoản ưu tiên thanh lý và chống pha loãng; cổ đông phổ thông đứng sau. Chào bán chứng khoán ra công chúng phải đăng ký với UBCKNN theo Luật Chứng khoán.'],
    f: [['V_post = I / F; V_pre = V_post − I', 'I: tiền đầu tư; F: tỷ lệ sở hữu nhà đầu tư mới'], ['V_post (VC) = Giá trị thoái vốn / (1 + r)ⁿ', 'r: tỷ suất mục tiêu; n: số năm đến khi thoái vốn'], ['F = I / (V_post × R)', 'R: tỷ lệ giữ lại sau các vòng pha loãng']],
    ex: { label: 'Giá trị thoái vốn dự kiến 100 tỷ sau 5 năm, tỷ suất mục tiêu 50%/năm, đầu tư 5 tỷ', run: () => E().corp.vcMethod({ exitValue: 100, target: 0.5, years: 5, invest: 5 }) },
    ex2: { label: 'Như trên nhưng dự kiến bị pha loãng còn giữ lại 80%', run: () => E().corp.vcMethod({ exitValue: 100, target: 0.5, years: 5, invest: 5, retention: 0.8 }) },
    mistakes: ['Nhầm định giá pre-money với post-money khi đọc tin gọi vốn.', 'Dùng chi phí vốn theo CAPM (10–15%) cho khởi nghiệp giai đoạn sớm.', 'Quên pha loãng ở các vòng sau.', 'Mua cổ phần chưa niêm yết mà không tính khả năng bán lại.'],
    go: [['Công cụ tính toán NPV/IRR', 'tools', null], ['Định giá DCF – FCFF', 'valuation', 'dcf']],
    quiz: [
      { q: 'Nhà đầu tư thiên thần góp 0,5 triệu USD và nhận 20% cổ phần. Định giá pre-money (triệu USD)?', num: () => 0.5 / 0.2 - 0.5, unit: 'triệu', tol: 0.001, why: 'Post-money = 0,5 / 20% = 2,5; pre-money = 2,5 − 0,5 = 2.' },
      { q: 'Giá trị thoái vốn 100 tỷ sau 5 năm, tỷ suất mục tiêu 50%/năm, đầu tư 5 tỷ. Tỷ lệ sở hữu cần nhận (%)?', num: () => E().corp.vcMethod({ exitValue: 100, target: 0.5, years: 5, invest: 5 }).value, unit: '%', tol: 0.05, why: '100 / 1,5⁵ = 13,17 tỷ; 5 / 13,17 ≈ 37,97%.' },
      { q: 'Cùng đề, dự kiến chỉ giữ lại 80% sau các vòng sau. Tỷ lệ cần nhận lúc đầu tư (%)?', num: () => E().corp.vcMethod({ exitValue: 100, target: 0.5, years: 5, invest: 5, retention: 0.8 }).value, unit: '%', tol: 0.05, why: '37,97% / 0,8 ≈ 47,46%.' },
      { q: 'Vì sao tỷ suất mục tiêu của quỹ mạo hiểm rất cao?', o: ['Vì quỹ tham lam', 'Vì phải bù cho xác suất thất bại cao và tính thiếu thanh khoản; giá trị thoái vốn là kịch bản thành công', 'Vì lãi suất ngân hàng cao', 'Vì luật quy định'], a: 1, why: 'Kịch bản thành công được chiết khấu mạnh để bù cho các khoản đầu tư thất bại trong danh mục.' },
    ], refs: ['metrick', 'damodaran', 'lck', 'owner2'] });

  add({ id: 'l61', m: 'm6', t: 'Xu hướng, đường trung bình, hỗ trợ – kháng cự', min: 25,
    goals: ['Xác định xu hướng đa khung thời gian', 'Tính SMA, EMA', 'Xác định vùng hỗ trợ – kháng cự'],
    body: ['Phân tích kỹ thuật nghiên cứu hành vi giá – khối lượng để hỗ trợ <b>thời điểm</b> và <b>quản trị rủi ro</b>; không thay thế phân tích giá trị.',
      '<b>SMA(n)</b> = trung bình giá đóng cửa n phiên; <b>EMA</b> đặt trọng số lớn hơn cho giá gần (α = 2/(n+1)). Giá trên MA dài hạn và MA dốc lên là dấu hiệu xu hướng tăng.',
      'Hỗ trợ/kháng cự là <b>vùng</b> giá nơi cung/cầu từng mạnh (đỉnh, đáy cũ), không phải một đường chính xác. Khối lượng xác nhận độ tin cậy của phá vỡ.',
      'Dùng giá đã điều chỉnh quyền; mọi tín hiệu cần điều kiện vô hiệu hóa (điểm cắt lỗ).'],
    f: [['SMA(n) = (P₁ + … + Pₙ) / n', ''], ['EMAₜ = Pₜ × α + EMAₜ₋₁ × (1 − α), α = 2/(n+1)', '']],
    ex: { label: 'SMA(20) phiên cuối của DMT (DEMO)', demo: true, run: () => { const b = DMT().bars; return E().technical.traceSMA(b.map((x) => x.c), b.map((x) => x.d), 20, b.length - 1); } },
    mistakes: ['Coi hỗ trợ/kháng cự là đường chính xác đến từng đồng.', 'Giao dịch theo tín hiệu mà không có điểm cắt lỗ.', 'Dùng giá chưa điều chỉnh.'],
    go: [['Phân tích kỹ thuật (DEMO)', 'technical', null]],
    quiz: [
      { q: 'Giá đóng cửa 5 phiên: 10; 11; 12; 13; 14. SMA(5)?', num: () => E().technical.traceSMA([10, 11, 12, 13, 14], ['1', '2', '3', '4', '5'], 5, 4).value, unit: '', tol: 0.001, why: '(10 + 11 + 12 + 13 + 14)/5 = 12.' },
      { q: 'Hệ số α của EMA(9)?', num: () => 2 / (9 + 1), unit: '', tol: 0.001, why: 'α = 2/(9 + 1) = 0,2.' },
      { q: 'Phá vỡ kháng cự đáng tin hơn khi…', o: ['Khối lượng thấp hơn trung bình', 'Khối lượng tăng mạnh và giá đóng cửa trên kháng cự', 'Xảy ra trong 5 phút đầu phiên', 'RSI dưới 30'], a: 1, why: 'Khối lượng xác nhận sức mua thật.' },
    ], refs: ['murphy', 'cfa'] });

  add({ id: 'l62', m: 'm6', t: 'Động lượng và biến động: RSI, MACD, Bollinger, ATR', min: 30,
    goals: ['Tính RSI theo Wilder', 'Đọc MACD và Bollinger Bands', 'Dùng ATR để đặt cắt lỗ và quy mô vị thế'],
    body: ['<b>RSI</b> (Wilder, 1978) = 100 − 100/(1 + RS), RS = trung bình tăng / trung bình giảm (làm mượt Wilder, thường 14 phiên). RSI > 70 là quá mua, < 30 là quá bán, nhưng trong xu hướng mạnh RSI có thể ở vùng này rất lâu.',
      '<b>MACD</b> = EMA(12) − EMA(26); đường tín hiệu = EMA(9) của MACD. <b>Bollinger</b> = SMA(20) ± 2 độ lệch chuẩn. <b>ATR</b> đo biên độ dao động trung bình, dùng đặt điểm cắt lỗ theo biến động.',
      'Nhiều chỉ báo cùng xây từ giá đóng cửa sẽ <b>trùng thông tin</b>: 3 chỉ báo động lượng cùng tín hiệu không phải là 3 bằng chứng độc lập.'],
    f: [['RSI = 100 − 100 / (1 + RS)', 'RS = Avg Gain / Avg Loss'], ['MACD = EMA12 − EMA26', ''], ['Bollinger = SMA20 ± 2σ', '']],
    ex: { label: 'RSI(14) phiên cuối của DMT (DEMO)', demo: true, run: () => { const b = DMT().bars; return E().technical.traceRSI(b.map((x) => x.c), b.map((x) => x.d), 14, b.length - 1); } },
    mistakes: ['Bán chỉ vì RSI > 70 trong xu hướng tăng mạnh.', 'Cộng điểm nhiều chỉ báo trùng thông tin.', 'Ghi MACD = MA(26) − MA(12) (một số tài liệu ghi ngược dấu và dùng MA thường): chuẩn của Gerald Appel là EMA(12) − EMA(26), tín hiệu là EMA(9) của MACD. Ngược dấu sẽ đảo toàn bộ tín hiệu cắt lên/cắt xuống.'],
    go: [['Phân tích kỹ thuật (DEMO)', 'technical', null]],
    quiz: [
      { q: 'Trung bình tăng 1,5; trung bình giảm 0,5. RSI?', num: () => 100 - 100 / (1 + 1.5 / 0.5), unit: '', tol: 0.05, why: 'RS = 3; RSI = 100 − 100/4 = 75.' },
      { q: 'RSI = 78 trong xu hướng tăng mạnh. Cách hiểu đúng?', o: ['Bắt buộc phải bán', 'Động lượng mạnh; cần thêm tín hiệu suy yếu mới hành động', 'Cổ phiếu sắp phá sản', 'Chỉ báo bị lỗi'], a: 1, why: 'Quá mua không đồng nghĩa với đảo chiều.' },
    ], refs: ['wilder', 'murphy'] });

  add({ id: 'l63', m: 'm6', t: 'Kiểm định chiến lược (backtest) và các thiên lệch', min: 25,
    goals: ['Đọc kết quả backtest đúng cách', 'Nhận diện thiên lệch nhìn trước, sống sót, quá khớp', 'Tính đến chi phí giao dịch'],
    body: ['Backtest chạy quy tắc giao dịch trên dữ liệu quá khứ. Kết quả đẹp trên quá khứ <b>không bảo đảm</b> tương lai.',
      'Thiên lệch thường gặp: <b>nhìn trước</b> (look-ahead: dùng thông tin chưa có tại thời điểm quyết định, ví dụ BCTC chưa công bố); <b>sống sót</b> (survivorship: chỉ kiểm định trên mã còn niêm yết); <b>quá khớp</b> (overfitting: thử quá nhiều tham số rồi chọn bộ đẹp nhất); bỏ qua <b>chi phí giao dịch, thuế, trượt giá</b> và thanh khoản.',
      'Cách giảm: chia dữ liệu trong mẫu/ngoài mẫu, ít tham số, kiểm định nhiều giai đoạn thị trường, so sánh với chiến lược mua và nắm giữ.',
      '<b>Kiểm định thống kê</b>: lợi suất trung bình dương trên mẫu chưa chắc khác 0 thật. Thống kê t = x̄/(s/√n): với mẫu lớn, |t| > 1,96 mới bác bỏ được giả thuyết lợi suất trung bình bằng 0 ở mức ý nghĩa 5%. Thử 20 chiến lược ngẫu nhiên thì trung bình sẽ có 1 chiến lược "có ý nghĩa 5%" do may mắn: càng thử nhiều, càng phải đòi ngưỡng cao hơn.'],
    f: [['Lợi suất ròng ≈ Lợi suất gộp − (phí + thuế + trượt giá) × số lần giao dịch', ''], ['t = x̄ / (s / √n)', 'Kiểm định lợi suất trung bình khác 0']],
    ex: null,
    mistakes: ['Tối ưu tham số trên toàn bộ dữ liệu rồi báo cáo kết quả đó.', 'Không trừ thuế 0,1% và phí môi giới.'],
    go: [['Backtest chiến lược (DEMO)', 'backtest', null]],
    quiz: [
      { q: 'Chiến lược dùng LNST quý 4 để mua ngày 31/12, trong khi BCTC công bố cuối tháng 1 năm sau. Đây là thiên lệch…', o: ['Sống sót', 'Nhìn trước (look-ahead)', 'Xác nhận', 'Neo giá'], a: 1, why: 'Thông tin chưa có tại thời điểm quyết định.' },
      { q: 'Chiến lược có 36 tháng lợi suất, bình quân 1%/tháng, độ lệch chuẩn mẫu ≈ 4,06%. Thống kê t của lợi suất trung bình?', num: () => E().perf2.tMean(Array.from({ length: 36 }, (_, i) => (i % 2 ? 0.05 : -0.03))).value, unit: '', tol: 0.01, why: 't ≈ 1,48 < 1,96: chưa đủ bằng chứng chiến lược thật sự sinh lời.' },
      { q: 'Mỗi lượt mua + bán tốn 0,35% (phí và thuế), chiến lược giao dịch 20 lượt/năm. Chi phí ước tính mỗi năm (%)?', num: () => 0.0035 * 20, unit: '%', tol: 0.05, why: '0,35% × 20 = 7%/năm, đủ xóa sạch lợi thế của nhiều chiến lược.' },
    ], refs: ['backtest', 'cfa'] });

  // ===================== HP7 =====================

  add({ id: 'l64', m: 'm6', t: 'Lý thuyết Dow, các loại đồ thị và mô hình giá', min: 30,
    goals: ['Nắm 3 cấp xu thế và nguyên lý của lý thuyết Dow', 'Phân biệt đồ thị đường, thanh (bar), nến, điểm – hình', 'Nhận diện mô hình đảo chiều, tiếp diễn và đo mục tiêu giá'],
    body: ['Ba giả định của phân tích kỹ thuật: giá phản ánh mọi thông tin; giá vận động theo xu thế cho đến khi có tín hiệu đảo chiều; lịch sử có xu hướng lặp lại (do tâm lý đám đông). Đây là <b>giả định</b>, không phải quy luật được chứng minh.',
      '<b>Lý thuyết Dow</b> chia biến động thành 3 cấp: <b>xu thế cấp 1</b> (dài hạn, một đến vài năm), <b>cấp 2</b> (điều chỉnh ngược xu thế chính, vài tuần đến vài tháng), <b>cấp 3</b> (dao động vài ngày). Nguyên lý: chỉ số phản ánh mọi hành vi thị trường; hai chỉ số phải xác nhận lẫn nhau; khối lượng xác nhận xu thế; dùng giá đóng cửa.',
      'Đồ thị: <b>đường</b> (chỉ giá đóng cửa — đơn giản, ít thông tin); <b>thanh OHLC</b>; <b>nến Nhật</b> (thân nến = chênh lệch mở – đóng cửa, dễ đọc tâm lý phiên); <b>điểm – hình (P&F)</b> chỉ xét biến động giá (X tăng, O giảm), bỏ qua thời gian.',
      'Mô hình <b>đảo chiều</b>: vai – đầu – vai (đỉnh/đáy) gồm vai trái, đầu, vai phải và <b>đường cổ</b>; hoàn thành khi giá đóng cửa vượt đường cổ, khối lượng xác nhận. Mô hình <b>tiếp diễn</b>: tam giác, hình chữ nhật/bình hành (vùng tích lũy giữa hai biên song song), cốc – tay cầm. Quy ước đo mục tiêu: lấy chiều cao mô hình chiếu từ điểm phá vỡ.',
      'Các "lý thuyết" ngược đám đông như <b>lý thuyết lô lẻ</b> (nhà đầu tư nhỏ lẻ thường sai nên làm ngược lại) hay <b>lý thuyết người bán khống</b> (hai cách hiểu trái ngược nhau) là quan sát lịch sử, bằng chứng thực nghiệm yếu — chỉ nên xem như chỉ báo tâm lý phụ.'],
    f: [['Mục tiêu (đỉnh VĐV) = Đường cổ − (Đỉnh đầu − Đường cổ)', 'VĐV: vai – đầu – vai'], ['Mục tiêu (đáy VĐV) = Đường cổ + (Đường cổ − Đáy đầu)', ''], ['SMA(n) = ΣPᵢ / n', 'n càng nhỏ, đường càng bám sát giá']],
    ex: { label: 'Đỉnh vai – đầu – vai: đỉnh đầu 60.000, đường cổ 50.000 đồng', run: () => E().technical.hsTarget(60000, 50000) },
    ex2: { label: 'Đáy vai – đầu – vai: đáy đầu 40.000, đường cổ 50.000 đồng', run: () => E().technical.hsTarget(40000, 50000, true) },
    mistakes: ['Kết luận mô hình khi giá chưa đóng cửa vượt đường cổ.', 'Coi mục tiêu đo là giá chắc chắn đạt được.', 'Nhìn ra mô hình ở mọi nơi (thiên lệch xác nhận) — hãy kiểm định bằng backtest.', 'Dùng đồ thị đường để đọc biến động trong phiên.'],
    go: [['Phân tích kỹ thuật (DEMO)', 'technical', null], ['Backtest chiến lược', 'backtest', null]],
    quiz: [
      { q: 'Theo lý thuyết Dow, một đợt điều chỉnh giảm vài tuần trong xu hướng tăng dài hạn là…', o: ['Xu thế cấp 1', 'Xu thế cấp 2', 'Xu thế cấp 3', 'Không thuộc cấp nào'], a: 1, why: 'Cấp 2 là điều chỉnh ngược xu thế chính, kéo dài vài tuần đến vài tháng.' },
      { q: 'Mô hình đỉnh vai – đầu – vai: đỉnh đầu 45.000 đồng, đường cổ 38.000 đồng. Mục tiêu giá đo được (đồng)?', num: () => E().technical.hsTarget(45000, 38000).value, unit: 'đồng', tol: 1, why: 'Chiều cao 7.000; mục tiêu = 38.000 − 7.000 = 31.000 đồng (quy ước, không chắc chắn).' },
      { q: 'Loại đồ thị nào bỏ qua yếu tố thời gian, chỉ ghi biến động giá bằng X và O?', o: ['Đồ thị đường', 'Đồ thị nến', 'Đồ thị điểm – hình (P&F)', 'Đồ thị thanh'], a: 2, why: 'P&F chỉ thêm cột khi giá biến động đủ một ô.' },
      { q: 'Giá 5 phiên: 10, 11, 12, 13, 14 (nghìn đồng). SMA(5) phiên cuối?', num: () => E().technical.sma([10, 11, 12, 13, 14], 5)[4], unit: 'nghìn đồng', tol: 0.001, why: '(10 + 11 + 12 + 13 + 14)/5 = 12.' },
    ], refs: ['edwards', 'murphy', 'owner'] });
  add({ id: 'l71', m: 'm7', t: 'Đa dạng hóa và danh mục Markowitz', min: 30,
    goals: ['Tính lợi suất và rủi ro danh mục 2 tài sản', 'Hiểu vai trò của tương quan', 'Phân biệt rủi ro hệ thống và phi hệ thống'],
    body: ['Lợi suất kỳ vọng danh mục là bình quân gia quyền; nhưng <b>rủi ro danh mục nhỏ hơn bình quân gia quyền rủi ro</b> khi tương quan ρ < 1. Đó là lợi ích của đa dạng hóa (Markowitz, 1952).',
      'Đa dạng hóa loại bỏ được rủi ro <b>riêng</b> (phi hệ thống) của từng doanh nghiệp, nhưng không loại bỏ được rủi ro <b>thị trường</b> (hệ thống), phần được đo bằng beta.',
      '<b>Đường biên hiệu quả</b>: tập danh mục cho lợi suất cao nhất ở mỗi mức rủi ro. Kết quả tối ưu rất nhạy với ước lượng lợi suất kỳ vọng, nên cần giới hạn tỷ trọng.',
      'Trong khủng hoảng, tương quan giữa các cổ phiếu thường tăng, lợi ích đa dạng hóa giảm.'],
    f: [['E(Rp) = w₁E(R₁) + w₂E(R₂)', ''], ['σp² = w₁²σ₁² + w₂²σ₂² + 2w₁w₂ρσ₁σ₂', '']],
    ex: { label: '50/50 hai cổ phiếu: E(R) 10% & 14%, σ 20% & 30%, ρ = 0,2', run: () => E().performance.twoAsset(0.5, 0.10, 0.20, 0.14, 0.30, 0.2) },
    mistakes: ['Nắm 10 cổ phiếu cùng một ngành và cho là đã đa dạng hóa.', 'Tin tuyệt đối vào danh mục "tối ưu" từ dữ liệu lịch sử ngắn.'],
    go: [['Quản trị rủi ro danh mục', 'portfolio', 'risk'], ['Phân bổ tối ưu', 'portfolio', 'opt']],
    quiz: [
      { q: '50/50; σ₁ 20%, σ₂ 30%; ρ = 0,2. Độ lệch chuẩn danh mục (%)?', num: () => E().performance.twoAsset(0.5, 0.10, 0.20, 0.14, 0.30, 0.2).value, unit: '%', tol: 0.05, why: '√(0,25×0,04 + 0,25×0,09 + 2×0,25×0,2×0,2×0,3) = √0,0385 ≈ 19,62%, thấp hơn bình quân 25%.' },
      { q: 'Khi ρ = 1, độ lệch chuẩn danh mục bằng…', o: ['0', 'Bình quân gia quyền các σ', 'σ lớn nhất', 'Tổng các σ'], a: 1, why: 'Không có lợi ích đa dạng hóa khi tương quan hoàn hảo.' },
      { q: 'Loại rủi ro nào không thể loại bỏ bằng đa dạng hóa?', o: ['Rủi ro riêng doanh nghiệp', 'Rủi ro hệ thống (thị trường)', 'Rủi ro quản trị một công ty', 'Rủi ro mất một khách hàng lớn'], a: 1, why: 'Rủi ro hệ thống ảnh hưởng toàn thị trường.' },
    ], refs: ['markowitz', 'bkm', 'cfa'] });

  add({ id: 'l72', m: 'm7', t: 'Đo lường hiệu quả: TWR, MWR, Sharpe, Treynor, Jensen, VaR, Brinson', min: 30,
    goals: ['Phân biệt lợi suất theo thời gian (TWR) và theo tiền (MWR)', 'Tính Sharpe, hiểu VaR', 'Đọc phân tích đóng góp Brinson'],
    body: ['<b>TWR</b> loại bỏ ảnh hưởng của dòng tiền nạp/rút: đo kỹ năng người quản lý (chuẩn GIPS). <b>MWR</b> (= IRR/XIRR) phản ánh trải nghiệm thực của nhà đầu tư, bị ảnh hưởng bởi thời điểm nạp/rút.',
      '<b>Sharpe</b> = (Rp − Rf)/σp: lợi suất vượt trội trên mỗi đơn vị rủi ro tổng. Chỉ so sánh Sharpe cùng giai đoạn, cùng tần suất dữ liệu.',
      '<b>VaR</b> 95% một ngày: mức lỗ mà chỉ 5% số ngày vượt qua (trong điều kiện bình thường). VaR <b>không</b> cho biết lỗ lớn đến đâu trong 5% còn lại; CVaR (Expected Shortfall) bổ sung điều này.',
      '<b>Brinson</b>: chênh lệch so với chỉ số = hiệu ứng <b>phân bổ</b> (tỷ trọng ngành) + <b>lựa chọn</b> (cổ phiếu trong ngành) + <b>tương tác</b>.',
      'Các thước đo điều chỉnh rủi ro khác: <b>Treynor</b> = (Rp − Rf)/β dùng rủi ro hệ thống, hợp với danh mục là một phần của danh mục lớn đã đa dạng hóa; <b>alpha của Jensen</b> = Rp − [Rf + β(Rm − Rf)] là phần lợi suất vượt mức CAPM yêu cầu; <b>M²</b> đưa danh mục về cùng độ biến động với thị trường rồi so lợi suất (cùng thứ hạng với Sharpe nhưng đọc được bằng %); <b>tỷ số thông tin</b> (IR) = lợi suất vượt chỉ số chuẩn / tracking error, đo kỹ năng quản lý chủ động. Trước khi so sánh, phải kiểm tra phí đã được trừ chưa.'],
    f: [['Sharpe = (Rp − Rf) / σp', ''], ['Treynor = (Rp − Rf) / βp; α Jensen = Rp − [Rf + βp(Rm − Rf)]', ''], ['M² = (Rp − Rf) × σm/σp + Rf − Rm; IR = (Rp − Rb) / TE', ''], ['VaR tham số ≈ z × σ × Giá trị (z₉₅% = 1,645)', ''], ['TWR = Π(1 + rₖ) − 1', 'Nối các kỳ con']],
    ex: { label: 'Rp 12%, Rf 4%, σ 16%', run: () => E().performance.sharpe(0.12, 0.04, 0.16) },
    mistakes: ['Dùng MWR để đánh giá kỹ năng người quản lý quỹ.', 'Coi VaR là mức lỗ tối đa.', 'So sánh Sharpe tính từ dữ liệu ngày với Sharpe tính từ dữ liệu tháng.'],
    go: [['Hiệu suất danh mục', 'portfolio', 'perf'], ['Phân tích đóng góp (Brinson)', 'portfolio', 'attr'], ['Quản trị rủi ro', 'portfolio', 'risk']],
    quiz: [
      { q: 'Rp 12%, Rf 4%, σp 16%. Sharpe?', num: () => E().performance.sharpe(0.12, 0.04, 0.16).value, unit: '', tol: 0.005, why: '(12% − 4%)/16% = 0,5.' },
      { q: 'Danh mục 1 tỷ đồng, σ ngày 1,5%. VaR 95% một ngày theo phân phối chuẩn (triệu đồng, bỏ qua lợi suất trung bình)?', num: () => 1.645 * 0.015 * 1000, unit: 'triệu', tol: 0.1, why: '1,645 × 1,5% × 1.000 triệu ≈ 24,7 triệu.' },
      { q: 'Đánh giá kỹ năng người quản lý quỹ (không kiểm soát dòng tiền nhà đầu tư) nên dùng…', o: ['MWR', 'TWR', 'Lợi nhuận tuyệt đối', 'Số giao dịch'], a: 1, why: 'TWR loại bỏ ảnh hưởng thời điểm nạp/rút tiền.' },
      { q: 'Danh mục Rp 15%, β 1,25; Rf 5%; thị trường Rm 12%. Alpha của Jensen (%)?', num: () => E().perf2.jensen(0.15, 0.05, 1.25, 0.12).value, unit: '%', tol: 0.02, why: 'Yêu cầu theo CAPM = 5% + 1,25 × 7% = 13,75%; α = 15% − 13,75% = 1,25%.' },
      { q: 'Cùng danh mục: hệ số Treynor (%)?', num: () => E().perf2.treynor(0.15, 0.05, 1.25).value, unit: '%', tol: 0.02, why: '(15% − 5%) / 1,25 = 8% cho mỗi đơn vị beta (thị trường: 7%).' },
      { q: 'Danh mục Rp 15%, σp 25%; thị trường Rm 12%, σm 20%; Rf 5%. M² (%)?', num: () => E().perf2.m2(0.15, 0.05, 0.25, 0.12, 0.2).value, unit: '%', tol: 0.02, why: 'Điều chỉnh về σ thị trường: 5% + 10% × 20/25 = 13%; M² = 13% − 12% = 1%.' },
    ], refs: ['bkm', 'sharpe', 'brinson', 'cfa', 'owner2'] });

  add({ id: 'l73', m: 'm7', t: 'Trái phiếu: giá, YTM, duration', min: 35,
    goals: ['Định giá trái phiếu bằng chiết khấu dòng tiền', 'Hiểu quan hệ nghịch giữa giá và lợi suất', 'Dùng duration ước tính rủi ro lãi suất'],
    body: ['Giá trái phiếu = PV của coupon và mệnh giá, chiết khấu bằng lợi suất yêu cầu. Lợi suất ↑ thì giá ↓. Coupon > YTM thì giá > mệnh giá (premium); coupon < YTM thì giá < mệnh giá (discount).',
      '<b>YTM</b> là lãi suất làm PV dòng tiền bằng giá thị trường (giả định nắm đến đáo hạn và tái đầu tư coupon bằng YTM).',
      '<b>Modified duration</b>: % thay đổi giá xấp xỉ khi lợi suất đổi 1 điểm phần trăm: ΔP/P ≈ −D_mod × Δy. Convexity hiệu chỉnh khi Δy lớn.',
      'Trái phiếu doanh nghiệp Việt Nam còn có <b>rủi ro tín dụng</b> và <b>thanh khoản</b>; trái phiếu phát hành riêng lẻ chỉ dành cho nhà đầu tư chuyên nghiệp (Nghị định 65/2022/NĐ-CP). Đọc kỹ tài sản bảo đảm, điều khoản mua lại và tình hình tài chính tổ chức phát hành.'],
    f: [['P = Σ C/(1+y)ᵗ + F/(1+y)ⁿ', ''], ['ΔP/P ≈ −D_mod × Δy + ½ × Convexity × Δy²', '']],
    ex: { label: 'Mệnh giá 100.000, coupon 8%/năm, YTM 10%, còn 5 năm', run: () => E().fixedIncome.bond({ face: 100000, coupon: 0.08, freq: 1, ytm: 0.10, mode: 'years', years: 5 }) },
    mistakes: ['Nhầm coupon với lợi suất.', 'Bỏ qua rủi ro tín dụng vì "lãi cao".', 'Dùng duration cho thay đổi lợi suất rất lớn mà không tính convexity.'],
    go: [['Định giá trái phiếu', 'bonds', 'calc'], ['Tín dụng trái phiếu', 'bonds', 'credit']],
    quiz: [
      { q: 'Mệnh giá 100.000, coupon 8%/năm trả hằng năm, YTM 10%, còn 5 năm. Giá (đồng)?', num: () => E().fixedIncome.bond({ face: 100000, coupon: 0.08, freq: 1, ytm: 0.10, mode: 'years', years: 5 }).value, unit: 'đồng', tol: 5, why: 'PV coupon 8.000 × 3,7908 + 100.000/1,1⁵ ≈ 92.418.' },
      { q: 'Modified duration 4,2. Lợi suất tăng 1 điểm %. Giá thay đổi xấp xỉ (%)?', num: () => -4.2 * 0.01, unit: '%', tol: 0.05, why: '−4,2 × 1% = −4,2%.' },
      { q: 'Coupon 9%, YTM thị trường 7%. Giá trái phiếu so với mệnh giá?', o: ['Thấp hơn', 'Cao hơn', 'Bằng', 'Không xác định'], a: 1, why: 'Coupon cao hơn lợi suất yêu cầu nên trái phiếu được trả giá cao hơn mệnh giá.' },
    ], refs: ['fabozzi', 'nd65', 'cfa'] });

  // ===================== HP8 =====================
  add({ id: 'l74', m: 'm7', t: 'Quỹ đầu tư, ETF và quỹ hưu trí', min: 30,
    goals: ['Tính NAV/chứng chỉ quỹ, giá mua và giá bán lại', 'Hiểu cơ chế ETF: hoán đổi, iNAV, premium/discount, tracking error', 'Biết các loại quỹ ở Việt Nam và quỹ hưu trí bổ sung tự nguyện'],
    updated: 'Đối chiếu tháng 12/2026: hoạt động quỹ đầu tư chứng khoán theo Thông tư 98/2020/TT-BTC (thay thế Thông tư 229/2012 về ETF và các thông tư cũ về quỹ mở từ 01/01/2021), được sửa đổi bởi Thông tư 136/2025/TT-BTC. Kiểm tra văn bản hiện hành.',
    body: ['<b>Quỹ mở</b> (quỹ tương hỗ) phát hành và mua lại chứng chỉ quỹ (CCQ) hằng kỳ theo <b>NAV/CCQ</b> = (tổng tài sản theo giá thị trường − nợ phải trả) / số CCQ lưu hành. Nhà đầu tư đặt lệnh trước giờ đóng sổ và khớp ở NAV của kỳ định giá kế tiếp (<b>giá tương lai</b>), cộng phí phát hành hoặc trừ phí mua lại. <b>Quỹ đóng</b> có số CCQ cố định, giao dịch trên sàn nên giá có thể lệch NAV.',
      '<b>Quỹ ETF</b> mô phỏng một chỉ số và niêm yết trên sàn như cổ phiếu. Thành viên lập quỹ (công ty chứng khoán) và nhà đầu tư lớn có thể <b>hoán đổi</b> rổ cổ phiếu cơ cấu lấy lô CCQ (tối thiểu 100.000 CCQ theo Thông tư 98/2020) và ngược lại. Cơ chế này kéo giá ETF về sát <b>iNAV</b> (NAV tham chiếu trong phiên): khi giá cao hơn iNAV (premium) họ tạo thêm CCQ để bán; khi thấp hơn (discount) họ mua CCQ để đổi lấy cổ phiếu.',
      'Đánh giá ETF: <b>tracking difference</b> (chênh lệch lợi suất bình quân với chỉ số, chủ yếu do phí) và <b>tracking error</b> (độ lệch chuẩn của chênh lệch, cho biết quỹ bám chỉ số đều đặn đến đâu), cùng <b>tổng chi phí</b> và thanh khoản. Các loại quỹ khác: quỹ trái phiếu, quỹ cân bằng, quỹ đầu tư bất động sản (REIT), quỹ thành viên.',
      '<b>Quỹ hưu trí</b>: ngoài bảo hiểm xã hội bắt buộc, Việt Nam có <b>chương trình hưu trí bổ sung tự nguyện</b> (Nghị định 88/2016/NĐ-CP) do doanh nghiệp quản lý quỹ được cấp phép vận hành; người lao động và doanh nghiệp cùng đóng, tài khoản hưu trí cá nhân được đầu tư theo quy định. Đặc điểm của quỹ hưu trí: kỳ hạn rất dài, nghĩa vụ chi trả biết trước, nên phân bổ tài sản ưu tiên khớp dòng tiền chi trả (đầu tư dựa trên nghĩa vụ nợ).',
      'Thuế: theo Luật Thuế TNCN số 109/2025/QH15, chuyển nhượng chứng chỉ quỹ mở nắm giữ từ 2 năm được <b>miễn thuế</b> (xem bài Thị trường chứng khoán Việt Nam).'],
    f: [['NAV/CCQ = (Tổng tài sản − Nợ phải trả) / Số CCQ', 'Định giá theo giá thị trường tại kỳ định giá'], ['Giá phát hành = NAV × (1 + phí phát hành); giá mua lại = NAV × (1 − phí mua lại)', ''], ['Premium = Giá ETF / iNAV − 1', ''], ['Tracking error = độ lệch chuẩn (R_quỹ − R_chỉ số)', 'Năm hóa × √(số kỳ/năm)']],
    ex: { label: 'Quỹ mở: tổng tài sản 1.050 tỷ, nợ phải trả 50 tỷ, 80 triệu CCQ, phí phát hành 1%, phí mua lại 2%', run: () => E().fund.nav({ assets: 1050e9, liabilities: 50e9, units: 80e6, issueFee: 0.01, redeemFee: 0.02 }) },
    ex2: { label: 'Tracking error theo tháng: quỹ 2%, 1%, −1%; chỉ số 1,5%, 1,2%, −0,8% (năm hóa × √12)', run: () => E().fund.trackingError([0.02, 0.01, -0.01], [0.015, 0.012, -0.008], 12) },
    mistakes: ['Nghĩ rằng CCQ có NAV thấp (10.000 đ) là "rẻ" hơn CCQ NAV cao.', 'Mua ETF khi giá đang cao hơn iNAV nhiều.', 'Chỉ nhìn lợi suất quá khứ, bỏ qua tổng chi phí và tracking error.', 'Nhầm quỹ mở (mua lại theo NAV) với quỹ đóng (giá do thị trường quyết định).'],
    go: [['Phân tích ETF', 'etf', null], ['Quỹ đầu tư', 'funds', null], ['Kế hoạch hưu trí', 'wealth', 'retire']],
    quiz: [
      { q: 'Quỹ mở có tổng tài sản 1.050 tỷ, nợ phải trả 50 tỷ, 80 triệu CCQ. NAV/CCQ (đồng)?', num: () => E().fund.nav({ assets: 1050e9, liabilities: 50e9, units: 80e6 }).value, unit: 'đồng', tol: 1, why: '(1.050 − 50) tỷ / 80 triệu = 12.500 đ.' },
      { q: 'Cùng quỹ, phí mua lại 2%. Nhà đầu tư bán lại 1 CCQ nhận (đồng, trước thuế)?', num: () => E().fund.nav({ assets: 1050e9, liabilities: 50e9, units: 80e6, redeemFee: 0.02 }).intermediates.redeemPrice, unit: 'đồng', tol: 1, why: '12.500 × 98% = 12.250 đ.' },
      { q: 'ETF giao dịch 25,5 nghìn đồng trong khi iNAV 25 nghìn. Premium (%)?', num: () => E().fund.etfPremium(25.5, 25).value, unit: '%', tol: 0.01, why: '25,5 / 25 − 1 = 2%: đang mua đắt hơn giá trị rổ cổ phiếu.' },
      { q: 'Cơ chế nào giữ giá ETF sát iNAV?', o: ['Biên độ giá ±7%', 'Giao dịch hoán đổi rổ cổ phiếu – lô CCQ của thành viên lập quỹ và nhà đầu tư lớn', 'Quỹ cam kết mua lại theo giá trần', 'Ủy ban Chứng khoán can thiệp'], a: 1, why: 'Chênh lệch giá – iNAV tạo cơ hội kinh doanh chênh lệch giá qua hoán đổi, kéo giá về gần iNAV.' },
    ], refs: ['tt98', 'nd88', 'bkm', 'pit', 'owner2'] });

  add({ id: 'l75', m: 'm7', t: 'Phân bổ tài sản và chiến lược quản trị danh mục', min: 30,
    goals: ['Phân biệt phân bổ tài sản chiến lược (SAA) và chiến thuật (TAA)', 'Biết các cách tái cân bằng', 'Phân biệt chiến lược chủ động và thụ động cho cổ phiếu, trái phiếu'],
    body: ['<b>Phân bổ tài sản chiến lược (SAA)</b>: tỷ trọng dài hạn giữa các lớp tài sản (cổ phiếu, trái phiếu, tiền gửi, vàng, bất động sản…) xây dựng từ mục tiêu, khả năng và mức sẵn sàng chịu rủi ro, thời hạn và ràng buộc trong <b>Bản chính sách đầu tư (IPS)</b>. Nghiên cứu của Brinson và cộng sự cho thấy phần lớn biến động lợi suất của quỹ đến từ quyết định phân bổ tài sản, không phải chọn cổ phiếu.',
      '<b>Phân bổ tài sản chiến thuật (TAA)</b>: lệch tạm thời khỏi tỷ trọng chiến lược trong biên độ cho phép (ví dụ cổ phiếu 60% ± 10%) để tận dụng nhận định ngắn hạn về định giá hoặc chu kỳ. TAA là cược chủ động, phải được đo bằng phần lợi suất tăng thêm so với SAA.',
      '<b>Tái cân bằng</b>: theo lịch (hằng quý, hằng năm), theo ngưỡng (khi tỷ trọng lệch quá ±5%) hoặc kết hợp. Tái cân bằng buộc "bán phần đã tăng, mua phần đã giảm", chống lại tâm lý chạy theo; đổi lại phải trả phí và thuế. Các chiến lược động: <b>mua và nắm giữ</b>, <b>tỷ trọng cố định</b> (tái cân bằng), <b>bảo hiểm danh mục tỷ trọng cố định (CPPI)</b>: phần cổ phiếu = hệ số × (giá trị danh mục − mức sàn).',
      '<b>Cổ phiếu</b>: chiến lược <b>thụ động</b> mô phỏng chỉ số (ETF, quỹ chỉ số) chi phí thấp; <b>chủ động</b> chọn cổ phiếu hoặc ngành để vượt chỉ số (đo bằng alpha, tỷ số thông tin); phong cách giá trị/tăng trưởng, vốn hóa lớn/nhỏ. <b>Trái phiếu</b>: thụ động (mua nắm giữ, mô phỏng chỉ số), <b>phòng hộ lãi suất</b> (immunization: đặt duration danh mục bằng thời hạn nghĩa vụ chi trả để rủi ro giá và rủi ro tái đầu tư bù trừ nhau), <b>bậc thang kỳ hạn</b>, và chủ động (dự báo lãi suất, chênh lệch tín dụng).'],
    f: [['CPPI: Cổ phiếu = m × (Giá trị danh mục − Sàn)', 'm: hệ số nhân; phần còn lại vào tài sản an toàn'], ['Phòng hộ: Duration danh mục = Thời hạn nghĩa vụ', 'Với nghĩa vụ một lần chi trả']],
    ex: null,
    mistakes: ['Đổi tỷ trọng chiến lược mỗi khi thị trường biến động.', 'Không bao giờ tái cân bằng nên danh mục trôi xa khỏi khẩu vị rủi ro.', 'Trả phí quản lý chủ động cao cho quỹ mà lợi suất sát chỉ số.', 'Dùng trái phiếu dài hạn cho tiền cần dùng trong 1 năm.'],
    go: [['Phân bổ tối ưu', 'portfolio', 'opt'], ['IPS / Tư vấn đầu tư', 'wealth', 'ips'], ['Định giá trái phiếu', 'bonds', 'calc']],
    quiz: [
      { q: 'Danh mục 1 tỷ đồng, mức sàn 800 triệu, hệ số CPPI 3. Số tiền phân bổ vào cổ phiếu (triệu đồng)?', num: () => 3 * (1000 - 800), unit: 'triệu', tol: 0.5, why: '3 × (1.000 − 800) = 600 triệu; 400 triệu vào tài sản an toàn.' },
      { q: 'Tỷ trọng chiến lược cổ phiếu 60% ± 10%. Hội đồng đầu tư tạm nâng lên 68% vì đánh giá cổ phiếu đang rẻ. Đây là…', o: ['Phân bổ tài sản chiến lược', 'Phân bổ tài sản chiến thuật', 'Phòng hộ lãi suất', 'Mô phỏng chỉ số'], a: 1, why: 'Lệch tạm thời trong biên độ cho phép dựa trên nhận định ngắn hạn.' },
      { q: 'Quỹ phải trả một khoản cố định sau 7 năm. Để phòng hộ rủi ro lãi suất, duration danh mục trái phiếu nên…', o: ['Bằng 7 năm', 'Ngắn nhất có thể', 'Dài nhất có thể', 'Không liên quan'], a: 0, why: 'Khi duration bằng thời hạn nghĩa vụ, lỗ giá và lãi tái đầu tư khi lãi suất đổi bù trừ nhau (xấp xỉ).' },
    ], refs: ['maginn', 'brinson', 'bkm', 'fabozzi', 'owner2'] });

  add({ id: 'l81', m: 'm8', t: 'Tài chính cá nhân và Bản chính sách đầu tư (IPS)', min: 30,
    goals: ['Lập thứ tự ưu tiên: dự phòng → bảo vệ → mục tiêu → đầu tư', 'Tính khoản tích lũy cần thiết', 'Lập IPS theo khung mục tiêu – ràng buộc'],
    body: ['Thứ tự thường được khuyến nghị: quỹ dự phòng (thường 3–6 tháng chi tiêu thiết yếu), bảo hiểm bảo vệ thu nhập, trả nợ lãi cao, rồi mới đầu tư dài hạn theo mục tiêu.',
      '<b>IPS</b> (Investment Policy Statement) theo khung CFA: <b>mục tiêu</b> (lợi suất yêu cầu, mức chịu rủi ro) và <b>ràng buộc</b> (thời hạn, thanh khoản, thuế, pháp lý, yếu tố riêng). Mức rủi ro chấp nhận = mức thấp hơn giữa <b>khả năng</b> chịu rủi ro và <b>thái độ</b> chấp nhận rủi ro.',
      'Phân bổ tài sản chiến lược quyết định phần lớn biến động của danh mục; chọn cổ phiếu chỉ là một phần.',
      'Dữ liệu khách hàng là thông tin nhạy cảm: chỉ lưu với sự đồng ý, mã hóa khi lưu trữ, không chia sẻ công khai.'],
    f: [['PMT tích lũy = FV × r / [(1 + r)ⁿ − 1]', 'Góp cuối kỳ'], ['Mức rủi ro IPS = min(Khả năng, Thái độ)', '']],
    ex: { label: 'Cần 1 tỷ sau 10 năm, lợi suất 6%/năm (0,5%/tháng): góp mỗi tháng (triệu)', run: () => E().tvm.pmt(0, 0.005, 120, 1000) },
    mistakes: ['Đầu tư toàn bộ khi chưa có quỹ dự phòng.', 'Lấy thái độ thích rủi ro làm mức rủi ro dù khả năng chịu rủi ro thấp.', 'Lưu hồ sơ khách hàng ở nơi công khai.'],
    go: [['Hồ sơ & sức khỏe tài chính', 'wealth', null], ['IPS / Tư vấn đầu tư', 'wealth', 'ips'], ['Kế hoạch hưu trí', 'wealth', 'retire']],
    quiz: [
      { q: 'Cần 1.000 triệu sau 120 tháng, lãi 0,5%/tháng, góp cuối mỗi tháng. Số tiền góp (triệu)?', num: () => E().tvm.pmt(0, 0.005, 120, 1000).value, unit: 'triệu', tol: 0.01, why: '1.000 × 0,005 / (1,005¹²⁰ − 1) ≈ 6,10 triệu/tháng.' },
      { q: 'Khách hàng thích rủi ro cao nhưng sắp nghỉ hưu, cần rút tiền trong 2 năm. Mức rủi ro IPS?', o: ['Cao (theo thái độ)', 'Thấp (theo khả năng chịu rủi ro)', 'Trung bình cộng', 'Không cần xác định'], a: 1, why: 'Lấy mức thấp hơn giữa khả năng và thái độ.' },
      { q: 'Chi tiêu thiết yếu 15 triệu/tháng. Quỹ dự phòng 6 tháng (triệu)?', num: () => 15 * 6, unit: 'triệu', tol: 0.5, why: '15 × 6 = 90 triệu.' },
    ], refs: ['cfa', 'bkm'] });

  add({ id: 'l82', m: 'm8', t: 'Đạo đức nghề nghiệp và tuân thủ', min: 20,
    goals: ['Nắm 7 nhóm chuẩn mực của CFA Institute', 'Nắm 8 nguyên tắc đạo đức nghề nghiệp ngành chứng khoán Việt Nam (VASB)', 'Nhận diện xung đột lợi ích, thông tin nội bộ', 'Biết nghĩa vụ pháp lý cơ bản tại Việt Nam'],
    body: ['Chuẩn mực CFA gồm 7 nhóm: (I) Tính chuyên nghiệp, (II) Tính toàn vẹn của thị trường vốn, (III) Nghĩa vụ với khách hàng, (IV) Nghĩa vụ với người sử dụng lao động, (V) Phân tích, khuyến nghị và hành động đầu tư, (VI) Xung đột lợi ích, (VII) Trách nhiệm với tư cách thành viên/ứng viên CFA.',
      'Nguyên tắc cốt lõi: có <b>cơ sở hợp lý</b> cho mọi khuyến nghị; tách bạch <b>sự kiện và ý kiến</b>; công bố xung đột lợi ích; ưu tiên lợi ích khách hàng; tính <b>phù hợp</b> của khuyến nghị.',
      'Luật Chứng khoán 2019 cấm giao dịch nội gián, thao túng thị trường, đưa thông tin sai lệch. Người hành nghề phải có chứng chỉ hành nghề phù hợp theo quy định.',
      'Tại Việt Nam, <b>Bộ quy tắc đạo đức nghề nghiệp ngành chứng khoán</b> của Hiệp hội Kinh doanh Chứng khoán (VASB, ban hành 15/6/2020) gồm <b>8 nguyên tắc</b>: (1) Nhận biết và tuân thủ pháp luật; (2) Cơ sở hạ tầng và nguồn lực phù hợp; (3) Đội ngũ chuyên nghiệp, năng lực phù hợp (chứng chỉ hành nghề, liên tục phát triển chuyên môn); (4) Cạnh tranh lành mạnh (thông tin trung thực, phí minh bạch, quảng cáo không gây hiểu lầm); (5) Hiểu biết và tôn trọng khách hàng (hiểu khách hàng, khuyến nghị phù hợp, hợp đồng bằng văn bản, hồ sơ đầy đủ, xử lý khiếu nại); (6) Quản lý xung đột lợi ích, vì lợi ích tối đa của khách hàng (lệnh khách hàng được ưu tiên trước giao dịch của nhân viên và tự doanh; bảo vệ tài sản khách hàng); (7) Bảo mật thông tin, cấm giao dịch nội gián và thao túng; (8) Môi trường, xã hội và quản trị (khuyến khích tố giác vi phạm, giới hạn quà tặng).',
      'Khi có <b>xung đột lợi ích trọng yếu</b>, theo VASB công ty không được tư vấn hay giao dịch cho khách hàng trừ khi đã: thông báo đầy đủ, đúng hạn cho khách hàng; có biện pháp quản lý xung đột bảo vệ khách hàng; có phê duyệt nội bộ bằng văn bản; thông báo các khoản phí, hoa hồng, lợi ích khác.'],
    f: [],
    ex: null,
    mistakes: ['Đưa khuyến nghị mua khi chính mình đang nắm giữ mà không công bố.', 'Trình bày dự phóng như sự thật.', 'Chia sẻ thông tin chưa công bố từ doanh nghiệp.'],
    go: [['Quy trình phân tích 20 bước', 'workflow', null]],
    quiz: [
      { q: 'Chuyên viên sở hữu cổ phiếu X và viết báo cáo khuyến nghị mua X. Việc cần làm?', o: ['Không cần làm gì', 'Công bố xung đột lợi ích trong báo cáo', 'Bán cổ phiếu sau khi báo cáo phát hành', 'Giữ bí mật'], a: 1, why: 'Chuẩn mực VI: công bố mọi vấn đề có thể ảnh hưởng tính khách quan.' },
      { q: 'Nhận được thông tin chưa công bố về kết quả kinh doanh từ người quen trong công ty. Hành động đúng?', o: ['Mua ngay', 'Không giao dịch, không chia sẻ thông tin đó', 'Chia sẻ cho khách hàng thân thiết', 'Mua với số lượng nhỏ'], a: 1, why: 'Đây là thông tin nội bộ; giao dịch dựa trên nó là vi phạm pháp luật.' },
      { q: 'Theo Bộ quy tắc VASB, khi lệnh của khách hàng và lệnh tự doanh của công ty cùng mua một mã, thứ tự đúng?', o: ['Tự doanh trước', 'Lệnh khách hàng được ưu tiên thực hiện trước', 'Lệnh nào giá trị lớn hơn trước', 'Tùy nhân viên môi giới'], a: 1, why: 'Nguyên tắc 6.2: giao dịch của khách hàng được ưu tiên trước giao dịch của nhân viên và của công ty.' },
      { q: 'Chuyên viên phân tích dùng xếp hạng tín dụng của bên thứ ba trong báo cáo. Theo VASB, cần làm gì?', o: ['Không cần ghi nguồn', 'Dẫn chiếu nguồn gốc thông tin', 'Ghi là phân tích của chính mình', 'Chỉ dùng khi khách hàng hỏi'], a: 1, why: 'Nguyên tắc 4.1: phải dẫn chiếu nguồn khi kết hợp thông tin của bên thứ ba.' },
    ], refs: ['cfaEthics', 'vasb', 'lck', 'ssc', 'owner'] });

  add({ id: 'l83', m: 'm8', t: 'Viết báo cáo phân tích và lộ trình nghề nghiệp', min: 20,
    goals: ['Cấu trúc một báo cáo phân tích chuyên nghiệp', 'Biết các chứng chỉ nghề nghiệp', 'Tự đánh giá năng lực sau lộ trình'],
    body: ['Cấu trúc báo cáo: Tóm tắt luận điểm và giá trị (khoảng) → Doanh nghiệp và ngành → Phân tích tài chính → Dự phóng và giả định → Định giá (phương pháp chính + đối chiếu, độ nhạy) → Rủi ro và điều kiện vô hiệu hóa → Phụ lục số liệu, nguồn. Mỗi con số cần ghi nguồn và kỳ.',
      'Chứng chỉ: <b>CFA</b> (3 cấp, phân tích và quản lý đầu tư), <b>CPA/ACCA</b> (kế toán, kiểm toán), <b>FRM</b> (quản trị rủi ro), <b>CFP</b> (hoạch định tài chính cá nhân). Tại Việt Nam, Luật Chứng khoán 2019 quy định chứng chỉ hành nghề: môi giới chứng khoán, phân tích tài chính, quản lý quỹ, do UBCKNN cấp.',
      'Lộ trình này giúp bạn <b>hiểu và thực hành</b> trên số liệu thật; nó không thay thế đào tạo có giảng viên, kinh nghiệm thực tế và chứng chỉ chính thức.'],
    f: [],
    ex: null,
    mistakes: ['Báo cáo chỉ có một con số giá mục tiêu, không có rủi ro.', 'Không ghi nguồn số liệu.'],
    go: [['Báo cáo nghiên cứu', 'report', null], ['Quy trình phân tích 20 bước', 'workflow', null]],
    quiz: [
      { q: 'Thành phần nào bắt buộc phải có trong báo cáo phân tích chuyên nghiệp?', o: ['Chỉ giá mục tiêu', 'Rủi ro và điều kiện làm luận điểm sai', 'Lời hứa lợi nhuận', 'Tin đồn thị trường'], a: 1, why: 'Người đọc cần biết điều gì có thể khiến kết luận sai.' },
      { q: 'Theo Luật Chứng khoán 2019, chứng chỉ hành nghề chứng khoán gồm…', o: ['Môi giới, phân tích tài chính, quản lý quỹ', 'Chỉ môi giới', 'CFA và ACCA', 'Kế toán trưởng'], a: 0, why: 'Ba loại chứng chỉ hành nghề do UBCKNN cấp.' },
    ], refs: ['cfa', 'lck', 'ssc'] });

  // ===================== Thuật ngữ =====================
  // [Tiếng Việt, English, định nghĩa ngắn, id bài]
  add({ id: 'l84', m: 'm8', t: 'Tài chính hành vi (1): thị trường hiệu quả và các thiên lệch nhận thức', min: 30,
    goals: ['Hiểu giả thuyết thị trường hiệu quả và giới hạn của nó', 'Nhận diện các lối tắt suy nghĩ: đại diện, sẵn có, neo', 'Nhận diện tự tin thái quá, thiên lệch xác nhận, nhận thức muộn'],
    body: ['<b>Tài chính truyền thống</b> giả định nhà đầu tư lý trí, tối đa hóa độ hữu dụng kỳ vọng và dùng hết thông tin. <b>Giả thuyết thị trường hiệu quả</b> (Fama, 1970) có ba dạng: <b>yếu</b> (giá đã phản ánh lịch sử giá, nên phân tích kỹ thuật không tạo lợi thế ổn định), <b>trung bình</b> (đã phản ánh mọi thông tin công khai, nên phân tích BCTC công bố cũng không), <b>mạnh</b> (phản ánh cả thông tin nội bộ).',
      '<b>Tài chính hành vi</b> chỉ ra con người ra quyết định với lý trí giới hạn và cảm xúc, và việc kinh doanh chênh lệch giá để sửa sai lệch có <b>giới hạn</b> (chi phí, rủi ro, không bán khống được), nên giá có thể lệch giá trị khá lâu. Pompian chia thiên lệch thành hai nhóm: <b>nhận thức</b> (sai trong xử lý thông tin, sửa được bằng kiến thức và quy trình) và <b>cảm xúc</b> (khó sửa, nên thích nghi bằng quy tắc) – xem bài (2).',
      '<b>Lối tắt đại diện</b>: đánh giá theo mức "giống khuôn mẫu", bỏ qua xác suất gốc và cỡ mẫu – ví dụ coi doanh nghiệp tăng trưởng 3 năm là "cổ phiếu tăng trưởng" mãi mãi, hoặc tin chuỗi phiên tăng sẽ tiếp diễn. <b>Lối tắt sẵn có</b>: đánh giá theo những gì dễ nhớ, mới xảy ra, được báo chí nói nhiều. <b>Neo và điều chỉnh</b>: bám vào một con số ban đầu (giá mua, đỉnh cũ, giá mục tiêu đầu tiên) rồi điều chỉnh quá ít.',
      '<b>Tự tin thái quá</b>: đánh giá quá cao hiểu biết và độ chính xác của dự báo (khoảng tin cậy quá hẹp), dẫn tới <b>giao dịch quá mức</b>. Barber và Odean (2000) thấy nhóm hộ gia đình giao dịch nhiều nhất có lợi suất ròng thấp hơn rõ rệt so với nhóm giao dịch ít, chủ yếu vì chi phí. Đi kèm: <b>ảo tưởng kiểm soát</b>, <b>thiên lệch tự quy</b> (thắng do tài, thua do xui), <b>thiên lệch xác nhận</b> (chỉ tìm thông tin ủng hộ quan điểm), <b>nhận thức muộn</b> ("biết ngay mà"), <b>bảo thủ</b> (chậm cập nhật khi có thông tin mới, như lợi nhuận bất ngờ).',
      'Cách tự bảo vệ: viết <b>luận điểm đầu tư</b> trước khi mua (lý do, giá trị ước tính, điều kiện sai thì bán); chủ động tìm lập luận phản bác; ghi nhật ký giao dịch và đo kết quả thật (TWR, so với chỉ số); tính đủ phí, thuế; dùng danh sách kiểm tra cố định thay cho cảm giác.'],
    f: [['Lợi suất ròng = Lợi suất gộp − Chi phí × Số lần giao dịch', 'Giao dịch quá mức bào mòn lợi suất'], ['t = x̄ / (s/√n)', 'Kiểm tra "kỹ năng" bằng số liệu: lợi suất cao vài kỳ chưa chắc khác 0 có ý nghĩa']],
    ex: { label: 'Nhà đầu tư lãi bình quân 1%/tháng trong 36 tháng, độ lệch chuẩn 4%: có phải kỹ năng?', run: () => E().perf2.tMean(Array.from({ length: 36 }, (_, i) => (i % 2 ? 0.05 : -0.03))) },
    mistakes: ['Mua vì "doanh nghiệp tốt" mà không hỏi giá đã phản ánh điều đó chưa (lẫn doanh nghiệp tốt với khoản đầu tư tốt).', 'Neo vào giá mua khi quyết định bán.', 'Kết luận có kỹ năng sau vài tháng thắng liên tiếp.', 'Chỉ đọc tin tức, diễn đàn ủng hộ mã mình đang giữ.'],
    go: [['Hiệu suất danh mục', 'portfolio', 'perf'], ['Backtest chiến lược', 'backtest', null], ['Nhật ký', 'log', null]],
    quiz: [
      { q: 'Theo giả thuyết thị trường hiệu quả dạng trung bình, chiến lược nào KHÔNG tạo được lợi nhuận vượt trội ổn định?', o: ['Chỉ phân tích kỹ thuật', 'Phân tích BCTC đã công bố', 'Cả hai', 'Không có chiến lược nào bị loại'], a: 2, why: 'Dạng trung bình bao gồm dạng yếu: giá đã phản ánh cả lịch sử giá và mọi thông tin công khai.' },
      { q: 'Nhà đầu tư không bán cổ phiếu dù luận điểm đã sai vì "phải về lại giá mua 40.000 đã". Thiên lệch chính?', o: ['Lối tắt sẵn có', 'Neo (vào giá mua)', 'Đại diện', 'Tự tin thái quá'], a: 1, why: 'Giá mua là điểm neo không liên quan đến giá trị tương lai.' },
      { q: 'Lợi suất bình quân 1%/tháng trong 36 tháng, độ lệch chuẩn mẫu 4,06%. Thống kê t?', num: () => E().perf2.tMean(Array.from({ length: 36 }, (_, i) => (i % 2 ? 0.05 : -0.03))).value, unit: '', tol: 0.01, why: 't = 1% / (4,06%/6) ≈ 1,48 < 1,96: chưa đủ bằng chứng là kỹ năng.' },
      { q: 'Sau khi đọc nhiều tin về một vụ phá sản trái phiếu, nhà đầu tư cho rằng mọi trái phiếu doanh nghiệp đều sắp vỡ nợ. Đây là…', o: ['Lối tắt sẵn có', 'Kế toán tinh thần', 'Hiệu ứng sở hữu', 'Bảo thủ'], a: 0, why: 'Sự kiện nổi bật, dễ nhớ bị đánh giá quá cao về xác suất.' },
    ], refs: ['fama', 'kt79', 'odean', 'pompian', 'intelligent', 'owner2'] });

  add({ id: 'l85', m: 'm8', t: 'Tài chính hành vi (2): lý thuyết triển vọng, cảm xúc và tâm lý bầy đàn', min: 30,
    goals: ['Tính giá trị cảm nhận theo lý thuyết triển vọng', 'Nhận diện sợ thua lỗ, hiệu ứng phân bổ, kế toán tinh thần, bầy đàn', 'Lập quy tắc giao dịch để hạn chế thiên lệch cảm xúc'],
    body: ['<b>Lý thuyết triển vọng</b> (Kahneman & Tversky, 1979; bản 1992): con người đánh giá <b>lãi/lỗ so với điểm tham chiếu</b> (thường là giá mua), không theo tổng tài sản. Hàm giá trị <b>lõm ở vùng lãi</b> (thích chắc ăn – ngại rủi ro), <b>lồi ở vùng lỗ</b> (dám liều để gỡ), và <b>dốc hơn ở vùng lỗ</b>: nỗi đau mất 100 lớn khoảng 2,25 lần niềm vui được 100 (hệ số sợ lỗ λ). Con người còn đánh trọng số quá cao cho xác suất nhỏ (thích "xổ số", cổ phiếu penny).',
      '<b>Hiệu ứng phân bổ</b> (Shefrin & Statman, 1985; Odean, 1998): <b>bán cổ phiếu lãi quá sớm, giữ cổ phiếu lỗ quá lâu</b>. Odean đo bằng tỷ lệ lãi được thực hiện (PGR) so với tỷ lệ lỗ được thực hiện (PLR): nhà đầu tư cá nhân Mỹ có PGR ≈ 14,8%, PLR ≈ 9,8%. Hệ quả: danh mục toàn "cổ phiếu kẹt", lại mất lợi ích thuế ở các thị trường cho trừ lỗ.',
      '<b>Kế toán tinh thần</b> (Thaler): chia tiền vào các "ngăn" riêng (tiền lãi coi như "tiền chùa" nên dám mạo hiểm hơn). <b>Hiệu ứng sở hữu</b>: định giá thứ mình đang có cao hơn khi chưa có. <b>Sợ hối tiếc</b> và <b>thiên lệch hiện trạng</b>: trì hoãn quyết định. <b>Tâm lý bầy đàn</b>: làm theo số đông, khuếch đại bong bóng và bán tháo; ở thị trường nhiều nhà đầu tư cá nhân và dùng ký quỹ như Việt Nam, bầy đàn kết hợp đòn bẩy làm giảm sâu hơn khi bị bán giải chấp. <b>Thiên lệch tự kiểm soát</b>: tiêu dùng hôm nay thay vì tiết kiệm cho hưu trí.',
      '<b>Khung trình bày (framing)</b>: cùng một thông tin nhưng trình bày "được 200" hay "mất 400" cho quyết định khác nhau. Cách thích nghi: đặt trước quy tắc bán (cắt lỗ theo luận điểm, không theo giá mua), đánh giá cả danh mục thay vì từng mã, tự động hóa tiết kiệm và tái cân bằng định kỳ, hạn chế xem giá liên tục, giới hạn tỷ trọng mỗi mã và mức ký quỹ.'],
    f: [['v(x) = x^α (x ≥ 0); v(x) = −λ(−x)^β (x < 0)', 'α = β = 0,88; λ = 2,25 (Tversky & Kahneman, 1992)'], ['PGR = RG/(RG + PG); PLR = RL/(RL + PL)', 'Hiệu ứng phân bổ khi PGR > PLR']],
    ex: { label: 'Giá trị cảm nhận của khoản lỗ 100 (so với lãi 100 → 57,54)', run: () => E().behavior.prospect(-100) },
    ex2: { label: 'Nhật ký: 20 lần bán có lãi, 80 mã lãi đang giữ; 10 lần bán lỗ, 90 mã lỗ đang giữ', run: () => E().behavior.disposition({ realizedGains: 20, paperGains: 80, realizedLosses: 10, paperLosses: 90 }) },
    mistakes: ['Chốt lời sớm "cho chắc" nhưng gồng lỗ "chờ về bờ".', 'Bình quân giá xuống liên tục để giảm nỗi đau thay vì xem lại luận điểm.', 'Dùng tiền lãi để mua mã rủi ro cao vì coi đó là "tiền chùa".', 'Mua theo đám đông khi thanh khoản và ký quỹ đã ở mức kỷ lục.'],
    go: [['Hiệu suất danh mục', 'portfolio', 'perf'], ['IPS / Tư vấn đầu tư', 'wealth', 'ips'], ['Quản trị rủi ro danh mục', 'portfolio', 'risk']],
    quiz: [
      { q: 'Theo hàm giá trị (λ = 2,25; α = β = 0,88), giá trị cảm nhận của khoản lỗ 100?', num: () => E().behavior.prospect(-100).value, unit: '', tol: 0.05, why: '−2,25 × 100^0,88 ≈ −129,47, trong khi lãi 100 chỉ ≈ 57,54.' },
      { q: 'Cược 50/50: thua mất 100. Theo hàm giá trị trên, cần lãi tối thiểu bao nhiêu để thấy đáng chơi?', num: () => E().behavior.lossBreakEven(100).value, unit: '', tol: 0.5, why: '(2,25 × 100^0,88)^(1/0,88) ≈ 251,3: phải lãi gấp khoảng 2,5 lần khoản lỗ.' },
      { q: 'Nhật ký giao dịch: 20 lần bán có lãi trong khi 80 mã lãi vẫn giữ; 10 lần bán lỗ trong khi 90 mã lỗ vẫn giữ. PGR − PLR (%)?', num: () => E().behavior.disposition({ realizedGains: 20, paperGains: 80, realizedLosses: 10, paperLosses: 90 }).value, unit: '%', tol: 0.05, why: 'PGR 20% − PLR 10% = 10 điểm %: có hiệu ứng phân bổ.' },
      { q: 'Vì sao nhiều người chốt lời sớm nhưng giữ cổ phiếu lỗ?', o: ['Vì thuế', 'Vì hàm giá trị lõm ở vùng lãi (ngại rủi ro) và lồi ở vùng lỗ (dám liều để gỡ)', 'Vì phí giao dịch', 'Vì quy định T+2'], a: 1, why: 'Đó là giải thích của lý thuyết triển vọng cho hiệu ứng phân bổ.' },
      { q: 'Quy tắc nào giúp hạn chế thiên lệch cảm xúc hiệu quả nhất?', o: ['Xem bảng giá liên tục để phản ứng nhanh', 'Viết trước điều kiện bán theo luận điểm đầu tư và tái cân bằng theo lịch', 'Chỉ mua mã đang được bàn nhiều', 'Tăng ký quỹ khi thua để gỡ'], a: 1, why: 'Thiên lệch cảm xúc khó sửa nên cần quy tắc lập sẵn khi bình tĩnh.' },
    ], refs: ['kt79', 'odean', 'thaler', 'pompian', 'owner2'] });

  add({ id: 'l91', m: 'm9', t: 'Hợp đồng kỳ hạn, hợp đồng tương lai và HĐTL chỉ số VN30', min: 40,
    goals: ['Phân biệt hợp đồng kỳ hạn và hợp đồng tương lai', 'Tính lãi/lỗ hằng ngày, ký quỹ và giá lý thuyết', 'Phòng ngừa rủi ro danh mục bằng HĐTL chỉ số'],
    updated: 'Đối chiếu tháng 12/2026: thị trường phái sinh theo Nghị định 158/2020/NĐ-CP; HĐTL chỉ số VN30 niêm yết tại HNX, bù trừ – thanh toán qua VSDC; hệ thống giao dịch KRX vận hành từ 05/5/2025 đổi mã hợp đồng và cơ chế ký quỹ. Tỷ lệ ký quỹ thay đổi theo thời kỳ: kiểm tra thông báo của VSDC và công ty chứng khoán.',
    body: ['<b>Hợp đồng kỳ hạn</b> (forward): thỏa thuận riêng giữa hai bên mua/bán một tài sản tại ngày tương lai với giá chốt hôm nay; không chuẩn hóa, thanh toán khi đáo hạn, có <b>rủi ro đối tác</b>. Ví dụ thường gặp: kỳ hạn ngoại tệ của ngân hàng cho doanh nghiệp xuất nhập khẩu. <b>Hợp đồng tương lai</b> (futures): chuẩn hóa, giao dịch trên Sở, có <b>trung tâm thanh toán bù trừ</b> đứng giữa và <b>ký quỹ</b>, lãi/lỗ được <b>điều chỉnh theo giá thị trường hằng ngày</b> (mark-to-market) nên rủi ro đối tác rất thấp.',
      '<b>HĐTL chỉ số VN30</b>: tài sản cơ sở là chỉ số VN30; <b>hệ số nhân 100.000 đồng/điểm</b>; biên độ giá ±7%; thanh toán <b>bằng tiền</b> theo giá thanh toán cuối cùng (chỉ số VN30 đóng cửa ngày giao dịch cuối cùng); có các tháng đáo hạn: tháng hiện tại, tháng kế tiếp và hai tháng cuối quý gần nhất. Từ khi áp dụng KRX, mã hợp đồng theo cấu trúc 9 ký tự (ví dụ 41I1GC000: 4 = chứng khoán phái sinh, 1 = HĐTL, I1 = VN30, G = năm 2026, C = tháng 12), nhiều bảng giá vẫn hiển thị kiểu cũ VN30F2612.',
      '<b>Ký quỹ</b>: nhà đầu tư nộp ký quỹ ban đầu bằng một tỷ lệ của giá trị hợp đồng (ví dụ 17% × 1.300 điểm × 100.000 đ ≈ 22 triệu đồng/hợp đồng) nên <b>đòn bẩy</b> khoảng 5–6 lần. Theo cơ chế KRX, VSDC tính tổng giá trị ký quỹ yêu cầu theo vị thế cuối ngày (ký quỹ rủi ro, ký quỹ song hành, ký quỹ tối thiểu…); tài khoản không nộp đủ ký quỹ bổ sung trước hạn (14h ngày T+1 theo hướng dẫn của các CTCK) sẽ bị <b>chặn giao dịch</b>. Nhà đầu tư có thể mở tài khoản phái sinh và giao dịch ngay trong ngày.',
      '<b>Định giá</b> (mô hình chi phí nắm giữ): F₀ = S₀ × e^((r − q)T). Giá tương lai cao hơn giao ngay khi lãi suất lớn hơn tỷ suất cổ tức (<b>contango</b>), thấp hơn khi ngược lại hoặc thị trường bi quan (<b>backwardation</b>). <b>Cơ sở</b> (basis) = giao ngay − tương lai, hội tụ về 0 khi đáo hạn. Ở Việt Nam, HĐTL VN30 nhiều lúc giao dịch thấp hơn chỉ số do không bán khống được rổ cổ phiếu để kinh doanh chênh lệch giá.',
      '<b>Phòng ngừa rủi ro</b>: người đang nắm danh mục cổ phiếu lo thị trường giảm thì <b>bán HĐTL</b> (short hedge); người sắp có tiền mua cổ phiếu, lo giá tăng thì <b>mua HĐTL</b> (long hedge). Số hợp đồng tối ưu N* = β × P / (F × hệ số nhân). <b>Hoán đổi</b> (swap) lãi suất và tiền tệ chủ yếu là công cụ của ngân hàng và doanh nghiệp: đổi dòng lãi cố định lấy thả nổi, hoặc đổi gốc và lãi giữa hai đồng tiền. Lưu ý: nhiều giáo trình dùng LIBOR làm lãi suất thả nổi, nhưng LIBOR đã ngừng công bố từ 6/2023, thay bằng các lãi suất như SOFR.'],
    f: [['F₀ = S₀ × e^((r − q)T)', 'q: tỷ suất cổ tức của rổ chỉ số; lãi kép liên tục'], ['Lãi/lỗ = (F_đóng − F_mở) × 100.000 × số HĐ', 'Đổi dấu với vị thế bán'], ['N* = β × P / (F × hệ số nhân)', 'Số HĐTL để phòng ngừa rủi ro hệ thống']],
    ex: { label: 'Mua 2 HĐ VN30 giá 1.300 điểm, ký quỹ 17%; giá thanh toán 3 ngày: 1.310 · 1.295,5 · 1.320', run: () => E().derivatives.futuresMTM({ side: 'long', contracts: 2, entry: 1300, settle: [1310, 1295.5, 1320], imRate: 0.17 }) },
    ex2: { label: 'Danh mục cổ phiếu 5 tỷ đồng, beta 1,2, HĐTL VN30 giá 1.300 điểm: số hợp đồng cần bán', run: () => E().derivatives.hedgeContracts(5e9, 1.2, 1300, 100000) },
    mistakes: ['Tính lợi suất trên giá trị danh nghĩa thay vì trên tiền ký quỹ (hoặc ngược lại) mà không nói rõ.', 'Không chuẩn bị tiền ký quỹ bổ sung, bị chặn giao dịch hoặc bị đóng vị thế.', 'Quên rằng HĐTL đáo hạn hằng tháng: giữ vị thế dài phải đảo hạn (roll) và chịu chênh lệch giá.', 'Phòng ngừa bằng số hợp đồng tính theo giá trị danh mục mà quên beta.', 'Coi chênh lệch HĐTL – chỉ số ở Việt Nam là cơ hội chênh lệch giá không rủi ro.'],
    go: [['Công cụ tính toán', 'tools', null], ['Quản trị rủi ro danh mục', 'portfolio', 'risk'], ['Tổng quan thị trường', 'overview', null]],
    quiz: [
      { q: 'Chỉ số 800 điểm, lãi suất phi rủi ro 6%/năm, tỷ suất cổ tức 1%/năm (kép liên tục). Giá lý thuyết HĐTL 3 tháng?', num: () => E().derivatives.futuresPrice(800, 0.06, 0.25, 0.01).value, unit: '', tol: 0.05, why: '800 × e^(0,05 × 0,25) ≈ 810,06 (ví dụ chuẩn trong Hull).' },
      { q: 'Mua 2 HĐ VN30 giá 1.300, đóng vị thế ở 1.320. Lãi (triệu đồng, bỏ qua phí, thuế)?', num: () => E().derivatives.futuresMTM({ side: 'long', contracts: 2, entry: 1300, settle: [1320] }).value / 1e6, unit: 'triệu', tol: 0.01, why: '(1.320 − 1.300) × 100.000 × 2 = 4 triệu đồng.' },
      { q: 'Cùng vị thế, ký quỹ ban đầu 17% giá trị hợp đồng. Lãi trên tiền ký quỹ (%)?', num: () => E().derivatives.futuresMTM({ side: 'long', contracts: 2, entry: 1300, settle: [1320], imRate: 0.17 }).intermediates.roeMargin, unit: '%', tol: 0.05, why: 'Ký quỹ = 1.300 × 100.000 × 2 × 17% = 44,2 triệu; 4 / 44,2 ≈ 9,05% trong khi chỉ số chỉ tăng 1,54%.' },
      { q: 'Danh mục 1 triệu USD, beta 1,5; HĐTL S&P 500 giá 1.000 điểm, hệ số nhân 250 USD. Số hợp đồng cần bán để phòng ngừa?', num: () => E().derivatives.hedgeContracts(1e6, 1.5, 1000, 250).value, unit: 'HĐ', tol: 0.01, why: '1,5 × 1.000.000 / (1.000 × 250) = 6 hợp đồng.' },
      { q: 'Điểm khác biệt cốt lõi giữa hợp đồng tương lai và hợp đồng kỳ hạn?', o: ['Hợp đồng tương lai không có ngày đáo hạn', 'Hợp đồng tương lai chuẩn hóa, giao dịch trên Sở, ký quỹ và thanh toán lãi/lỗ hằng ngày qua trung tâm bù trừ', 'Hợp đồng kỳ hạn luôn thanh toán bằng tiền', 'Không có khác biệt'], a: 1, why: 'Chuẩn hóa và bù trừ trung tâm làm giảm rủi ro đối tác.' },
    ], refs: ['hull', 'nd158', 'vn30f', 'krx', 'owner2'] });

  add({ id: 'l92', m: 'm9', t: 'Quyền chọn và chứng quyền có bảo đảm', min: 40,
    goals: ['Tính lãi/lỗ khi đáo hạn của quyền chọn mua, bán và các chiến lược', 'Hiểu giá trị nội tại, giá trị thời gian, ngang giá quyền chọn', 'Tính giá hòa vốn và lãi/lỗ chứng quyền có bảo đảm ở Việt Nam'],
    updated: 'Đối chiếu tháng 12/2026: chứng quyền có bảo đảm niêm yết giao dịch theo Thông tư 120/2020/TT-BTC (chào bán theo Nghị định 155/2020/NĐ-CP). Thị trường Việt Nam hiện có chứng quyền mua kiểu châu Âu, thanh toán bằng tiền. Kiểm tra quy chế hiện hành của Sở.',
    body: ['<b>Quyền chọn mua (call)</b> cho người mua quyền (không phải nghĩa vụ) mua tài sản ở <b>giá thực hiện K</b> trước hoặc tại ngày đáo hạn; <b>quyền chọn bán (put)</b> cho quyền bán. Người mua trả <b>phí quyền chọn</b>; người bán quyền nhận phí và gánh nghĩa vụ. Kiểu <b>châu Âu</b> chỉ thực hiện tại đáo hạn; kiểu <b>Mỹ</b> thực hiện bất cứ lúc nào.',
      'Khi đáo hạn: mua call lãi max(S_T − K, 0) − phí; mua put lãi max(K − S_T, 0) − phí. Người mua quyền lỗ tối đa bằng phí; người bán call không được bảo vệ có thể lỗ không giới hạn. Giá quyền chọn = <b>giá trị nội tại</b> (lãi nếu thực hiện ngay; trạng thái có lời ITM, ngang giá ATM, không có lời OTM) + <b>giá trị thời gian</b> (giảm dần về 0 khi gần đáo hạn). <b>Ngang giá quyền chọn</b> (châu Âu, không cổ tức): c + K·e^(−rT) = p + S₀.',
      '<b>Chiến lược cơ bản</b>: <b>bán quyền chọn mua có bảo đảm</b> (covered call: giữ cổ phiếu và bán call để thu phí, đổi lấy giới hạn mức lãi); <b>mua quyền chọn bán bảo vệ</b> (protective put: như mua bảo hiểm cho cổ phiếu); <b>chênh lệch giá tăng</b> (bull call spread: mua call K thấp, bán call K cao – chi phí thấp hơn, lãi bị chặn); <b>chênh lệch giá giảm</b> (bear put spread); <b>bướm</b> (butterfly); <b>straddle/strangle</b> (mua cả call và put – đặt cược vào biến động mạnh, bất kể chiều).',
      '<b>Chứng quyền có bảo đảm (CW)</b> ở Việt Nam do công ty chứng khoán phát hành trên cổ phiếu cơ sở, niêm yết trên HOSE. Hiện là <b>chứng quyền mua kiểu châu Âu, thanh toán bằng tiền</b>. <b>Tỷ lệ chuyển đổi</b> CR (ví dụ 4:1: 4 CW tương ứng 1 cổ phiếu). Khi đáo hạn, người giữ nhận (giá thanh toán − K)/CR mỗi CW nếu dương; giá thanh toán là bình quân giá đóng cửa của cổ phiếu cơ sở 5 phiên liền trước ngày đáo hạn. <b>Giá hòa vốn</b> của cổ phiếu = K + giá CW × CR. CW đòn bẩy cao, mất trắng nếu cổ phiếu không vượt K, và tổ chức phát hành đồng thời là tổ chức tạo lập thị trường.'],
    f: [['Mua call: max(S_T − K, 0) − c; mua put: max(K − S_T, 0) − p', 'Bán quyền: đổi dấu'], ['c + K·e^(−rT) = p + S₀', 'Ngang giá quyền chọn châu Âu, không cổ tức'], ['CW: [max(S_T − K, 0)/CR − Giá CW] × số CW; hòa vốn = K + Giá CW × CR', 'CR: số CW cho 1 cổ phiếu']],
    ex: { label: 'Bull call spread: mua call K = 100 (phí 5), bán call K = 110 (phí 2); giá khi đáo hạn 120', run: () => E().derivatives.optionStrategy([{ type: 'call', pos: 'long', K: 100, premium: 5 }, { type: 'call', pos: 'short', K: 110, premium: 2 }], 120) },
    ex2: { label: 'Chứng quyền: K = 30.000 đ, CR 4:1, mua 1.000 CW giá 1.500 đ; giá thanh toán 38.000 đ', run: () => E().derivatives.coveredWarrant({ strike: 30000, ratio: 4, price: 1500, settle: 38000, qty: 1000 }) },
    mistakes: ['Nghĩ rằng giá CW thấp (vài trăm đồng) là "rẻ" mà không tính tỷ lệ chuyển đổi.', 'Giữ CW không có lời đến sát đáo hạn, để giá trị thời gian mất hết.', 'Bán quyền chọn mua không có cổ phiếu bảo đảm (lỗ không giới hạn).', 'Quên rằng giá thanh toán CW là bình quân 5 phiên, không phải giá ngày đáo hạn.'],
    go: [['Công cụ tính toán', 'tools', null], ['Quản trị rủi ro danh mục', 'portfolio', 'risk']],
    quiz: [
      { q: 'Bull call spread: mua call K = 100 phí 5, bán call K = 110 phí 2. Lãi khi đáo hạn nếu giá 120?', num: () => E().derivatives.optionStrategy([{ type: 'call', pos: 'long', K: 100, premium: 5 }, { type: 'call', pos: 'short', K: 110, premium: 2 }], 120).value, unit: '', tol: 0.01, why: '(120 − 100 − 5) − (120 − 110 − 2) = 15 − 8 = 7; lãi tối đa = 10 − 3 = 7.' },
      { q: 'Cùng chiến lược: giá hòa vốn khi đáo hạn?', num: () => E().derivatives.optionStrategy([{ type: 'call', pos: 'long', K: 100, premium: 5 }, { type: 'call', pos: 'short', K: 110, premium: 2 }], 120).intermediates.breakEven[0], unit: '', tol: 0.05, why: 'K thấp + chi phí ròng = 100 + (5 − 2) = 103.' },
      { q: 'S₀ = 31, K = 30, r = 10%/năm, T = 3 tháng, call châu Âu giá 3. Giá put theo ngang giá?', num: () => E().derivatives.putCallParity({ S: 31, K: 30, r: 0.1, T: 0.25, call: 3 }).value, unit: '', tol: 0.01, why: 'p = 3 + 30 × e^(−0,025) − 31 ≈ 1,26.' },
      { q: 'Chứng quyền K = 30.000 đ, tỷ lệ 4:1, giá mua 1.500 đ/CW. Giá hòa vốn của cổ phiếu cơ sở (đồng)?', num: () => E().derivatives.coveredWarrant({ strike: 30000, ratio: 4, price: 1500, settle: 30000 }).intermediates.breakEven, unit: 'đồng', tol: 1, why: '30.000 + 1.500 × 4 = 36.000 đ.' },
      { q: 'Cùng CW, giá thanh toán 38.000 đ. Lãi trên mỗi CW so với giá mua (%)?', num: () => E().derivatives.coveredWarrant({ strike: 30000, ratio: 4, price: 1500, settle: 38000 }).intermediates.returnPct, unit: '%', tol: 0.05, why: '(38.000 − 30.000)/4 = 2.000; (2.000 − 1.500)/1.500 ≈ 33,3% trong khi cổ phiếu tăng 26,7% từ K.' },
    ], refs: ['hull', 'tt120', 'lck', 'hose', 'owner2'] });

  const GLOSSARY = [
    ['Độ bẩy kinh doanh (DOL)', 'Degree of operating leverage', '%Δ EBIT khi sản lượng đổi 1%; cao khi chi phí cố định lớn và gần điểm hòa vốn.', 'l58'],
    ['Độ bẩy tài chính (DFL)', 'Degree of financial leverage', '%Δ EPS khi EBIT đổi 1% = EBIT / (EBIT − lãi vay).', 'l58'],
    ['Điểm bàng quan EBIT – EPS', 'EBIT–EPS indifference point', 'Mức EBIT tại đó hai phương án tài trợ cho cùng EPS.', 'l58'],
    ['Nhu cầu vốn bổ sung (AFN)', 'Additional funds needed', 'Phần vốn phải vay hoặc phát hành thêm để tài trợ tài sản tăng theo doanh thu, sau khi trừ nợ phát sinh tự động và lợi nhuận giữ lại.', 'l59'],
    ['Lợi ích cộng hưởng', 'Synergy', 'Giá trị tăng thêm khi hai doanh nghiệp gộp lại so với tổng giá trị riêng lẻ.', 'l45'],
    ['Tách / chia công ty', 'Spin-off / Split-up', 'Tách: công ty cũ vẫn tồn tại, chuyển một phần sang công ty mới. Chia: công ty cũ chấm dứt, chuyển toàn bộ sang các công ty mới.', 'l45'],
    ['Bao thanh toán', 'Factoring', 'Bán khoản phải thu cho ngân hàng hoặc công ty tài chính để nhận tiền trước hạn.', 'l44'],
    ['Hoán đổi lãi suất', 'Interest rate swap', 'Hai bên trao đổi phần chênh lệch lãi cố định – thả nổi trên cùng số tiền danh nghĩa.', 'l44'],
    ['Tỷ giá kỳ hạn', 'Forward rate', 'Tỷ giá chốt hôm nay cho giao dịch ở một ngày tương lai; lý thuyết theo ngang giá lãi suất.', 'l44'],
    ['Giá tham chiếu điều chỉnh', 'Ex-rights adjusted price', 'Giá tham chiếu ngày giao dịch không hưởng quyền, giữ nguyên tổng giá trị của cổ đông.', 'l56'],
    ['Lá chắn thuế', 'Tax shield', 'Phần thuế tiết kiệm được nhờ lãi vay được trừ khi tính thuế TNDN: t × lãi vay.', 'l56'],
    ['Định giá pre-money / post-money', 'Pre-/post-money valuation', 'Giá trị doanh nghiệp ngay trước/sau khi nhận vốn đầu tư mới; post = pre + tiền đầu tư.', 'l57'],
    ['NAV', 'Net asset value', 'Giá trị tài sản ròng của quỹ = tài sản theo giá thị trường − nợ phải trả; tính trên mỗi chứng chỉ quỹ.', 'l74'],
    ['Sai số mô phỏng', 'Tracking error', 'Độ lệch chuẩn của chênh lệch lợi suất giữa quỹ và chỉ số chuẩn.', 'l74'],
    ['Phân bổ tài sản chiến lược / chiến thuật', 'SAA / TAA', 'Tỷ trọng dài hạn giữa các lớp tài sản / độ lệch tạm thời có chủ đích khỏi tỷ trọng đó.', 'l75'],
    ['Alpha của Jensen', 'Jensen’s alpha', 'Lợi suất vượt mức CAPM yêu cầu với beta của danh mục.', 'l72'],
    ['Thị trường hiệu quả', 'Efficient market hypothesis', 'Giá đã phản ánh thông tin (dạng yếu, trung bình, mạnh).', 'l84'],
    ['Tự tin thái quá', 'Overconfidence', 'Đánh giá quá cao hiểu biết và độ chính xác của dự báo; dẫn tới giao dịch quá mức.', 'l84'],
    ['Lý thuyết triển vọng', 'Prospect theory', 'Đánh giá lãi/lỗ so với điểm tham chiếu; nỗi đau mất mát lớn hơn niềm vui được tương đương.', 'l85'],
    ['Hiệu ứng phân bổ', 'Disposition effect', 'Xu hướng bán mã đang lãi quá sớm, giữ mã đang lỗ quá lâu.', 'l85'],
    ['Hợp đồng tương lai', 'Futures', 'Hợp đồng chuẩn hóa mua/bán tài sản ở giá chốt trước cho ngày tương lai; ký quỹ và thanh toán lãi/lỗ hằng ngày.', 'l91'],
    ['Cơ sở', 'Basis', 'Chênh lệch giá giao ngay − giá tương lai; hội tụ về 0 khi đáo hạn.', 'l91'],
    ['Quyền chọn', 'Option', 'Quyền (không phải nghĩa vụ) mua (call) hoặc bán (put) tài sản ở giá thực hiện.', 'l92'],
    ['Chứng quyền có bảo đảm', 'Covered warrant', 'Quyền chọn mua do CTCK phát hành trên cổ phiếu cơ sở, niêm yết, thanh toán bằng tiền.', 'l92'],
    ['Giao dịch ký quỹ', 'Margin trading', 'Mua chứng khoán bằng một phần vốn tự có, phần còn lại vay công ty chứng khoán.', 'l15'],
    ['Tỷ lệ ký quỹ duy trì', 'Maintenance margin', 'Tỷ lệ (tài sản − nợ vay)/tài sản tối thiểu; thấp hơn thì bị gọi ký quỹ bổ sung.', 'l15'],
    ['Bán khống', 'Short selling', 'Vay chứng khoán để bán, mua lại sau để trả; chưa được phép trên thị trường cơ sở Việt Nam.', 'l15'],
    ['Thị trường phi tập trung', 'Over-the-counter (OTC)', 'Giao dịch chứng khoán không niêm yết qua thương lượng, thỏa thuận.', 'l16'],
    ['Ngày giao dịch không hưởng quyền', 'Ex-rights / ex-dividend date', 'Từ ngày này người mua không được hưởng cổ tức/quyền của đợt đó.', 'l16'],
    ['Cổ phiếu quỹ', 'Treasury stock', 'Cổ phiếu do chính công ty mua lại; không biểu quyết, không nhận cổ tức.', 'l16'],
    ['Lý thuyết Dow', 'Dow Theory', 'Ba cấp xu thế (chính, điều chỉnh, ngắn hạn); chỉ số phải xác nhận nhau.', 'l64'],
    ['Vai – đầu – vai', 'Head and shoulders', 'Mô hình đảo chiều gồm vai trái, đầu, vai phải và đường cổ.', 'l64'],
    ['Tăng trưởng bền vững', 'Sustainable growth rate', 'g = tỷ lệ lợi nhuận giữ lại × ROE.', 'l31'],
    ['Giá trị thời gian của tiền', 'Time value of money (TVM)', 'Nguyên lý tiền hôm nay có giá trị hơn tiền tương lai do chi phí cơ hội và lạm phát.', 'l11'],
    ['Lãi suất hiệu dụng năm', 'Effective annual rate (EAR)', 'Lãi suất thực nhận cả năm sau khi tính ghép lãi.', 'l11'],
    ['Giá trị hiện tại ròng', 'Net present value (NPV)', 'Tổng giá trị hiện tại của mọi dòng tiền, kể cả vốn đầu tư ban đầu.', 'l12'],
    ['Tỷ suất hoàn vốn nội bộ', 'Internal rate of return (IRR)', 'Lãi suất làm NPV bằng 0.', 'l12'],
    ['Lợi suất nắm giữ', 'Holding period return (HPR)', 'Tổng lợi suất trong thời gian nắm giữ, gồm chênh lệch giá và cổ tức.', 'l13'],
    ['Tăng trưởng kép bình quân', 'CAGR', 'Tốc độ tăng trưởng đều mỗi năm cho ra cùng kết quả cuối kỳ.', 'l13'],
    ['Độ lệch chuẩn', 'Standard deviation (σ)', 'Mức phân tán của lợi suất quanh giá trị trung bình.', 'l13'],
    ['Mức sụt giảm tối đa', 'Maximum drawdown', 'Mức giảm lớn nhất từ đỉnh đến đáy trong giai đoạn.', 'l13'],
    ['Biên độ dao động giá', 'Price limit', 'Mức tăng/giảm tối đa trong ngày so với giá tham chiếu.', 'l14'],
    ['Giá đã điều chỉnh', 'Adjusted price', 'Giá quá khứ đã loại bỏ tác động cơ học của cổ tức, phát hành thêm.', 'l14'],
    ['Báo cáo tài chính hợp nhất', 'Consolidated financial statements', 'BCTC của công ty mẹ và các công ty con như một thực thể.', 'l21'],
    ['Ý kiến kiểm toán ngoại trừ', 'Qualified opinion', 'BCTC trung thực trừ một số vấn đề kiểm toán viên nêu rõ.', 'l21'],
    ['Thuyết minh báo cáo tài chính', 'Notes to financial statements', 'Phần giải thích chính sách và chi tiết khoản mục (B09-DN).', 'l21'],
    ['Nợ ròng', 'Net debt', 'Nợ vay có lãi trừ tiền và tương đương tiền.', 'l22'],
    ['Vốn lưu động', 'Working capital', 'Vốn gắn vào phải thu, tồn kho, trừ phải trả người bán.', 'l22'],
    ['Lợi nhuận gộp', 'Gross profit', 'Doanh thu thuần trừ giá vốn hàng bán.', 'l23'],
    ['EBIT', 'Earnings before interest and taxes', 'Lợi nhuận trước lãi vay và thuế.', 'l23'],
    ['EBITDA', 'EBIT + depreciation & amortization', 'EBIT cộng khấu hao; chỉ tiêu phân tích, không phải chỉ tiêu VAS.', 'l23'],
    ['Lợi nhuận cốt lõi', 'Core earnings', 'Lợi nhuận đã loại các khoản không lặp lại.', 'l23'],
    ['Lưu chuyển tiền thuần từ HĐKD', 'Cash flow from operations (CFO)', 'Tiền thực thu – chi từ hoạt động kinh doanh chính.', 'l24'],
    ['Chi đầu tư tài sản cố định', 'Capital expenditure (CAPEX)', 'Tiền chi mua sắm, xây dựng tài sản dài hạn.', 'l24'],
    ['Dòng tiền tự do', 'Free cash flow (FCF)', 'Dòng tiền còn lại sau khi đã đầu tư duy trì và phát triển.', 'l24'],
    ['Tỷ suất sinh lời trên vốn chủ', 'Return on equity (ROE)', 'LNST cổ đông mẹ / VCSH bình quân.', 'l31'],
    ['Phân tích DuPont', 'DuPont analysis', 'Tách ROE thành biên lợi nhuận, vòng quay tài sản, đòn bẩy.', 'l31'],
    ['Hệ số thanh toán nhanh', 'Quick ratio', '(TSNH − Hàng tồn kho) / Nợ ngắn hạn.', 'l32'],
    ['Khả năng trả lãi', 'Interest coverage ratio (ICR)', 'EBIT / Chi phí lãi vay.', 'l32'],
    ['Đòn bẩy tài chính', 'Financial leverage', 'Mức sử dụng nợ để tài trợ tài sản (TTS/VCSH, D/E).', 'l32'],
    ['Chu kỳ chuyển đổi tiền mặt', 'Cash conversion cycle (CCC)', 'DIO + DSO − DPO.', 'l33'],
    ['Tỷ lệ dồn tích', 'Accrual ratio', '(LNST − CFO) / Tổng tài sản bình quân.', 'l34'],
    ['Lãi suất thực', 'Real interest rate', 'Lãi suất danh nghĩa sau khi loại lạm phát.', 'l41'],
    ['Đồng hồ đầu tư', 'Investment clock', 'Khung 4 pha chu kỳ theo tăng trưởng và lạm phát.', 'l41'],
    ['Năm áp lực cạnh tranh', 'Porter’s five forces', 'Khung đánh giá mức độ cạnh tranh và lợi nhuận ngành.', 'l42'],
    ['Ngành chu kỳ', 'Cyclical industry', 'Ngành có lợi nhuận biến động mạnh theo chu kỳ kinh tế.', 'l42'],
    ['Lợi thế cạnh tranh bền vững', 'Economic moat', 'Lợi thế giúp duy trì ROIC > WACC lâu dài.', 'l43'],
    ['Tỷ suất sinh lời trên vốn đầu tư', 'Return on invested capital (ROIC)', 'NOPAT / Vốn đầu tư.', 'l43'],
    ['Mô hình định giá tài sản vốn', 'CAPM', 'Ke = Rf + β × ERP.', 'l51'],
    ['Phần bù rủi ro thị trường', 'Equity risk premium (ERP)', 'Lợi suất vượt trội nhà đầu tư đòi hỏi khi nắm cổ phiếu so với tài sản phi rủi ro.', 'l51'],
    ['Hệ số beta', 'Beta (β)', 'Độ nhạy lợi suất cổ phiếu với thị trường.', 'l51'],
    ['Chi phí vốn bình quân gia quyền', 'WACC', 'Chi phí vốn của toàn doanh nghiệp, gồm nợ và vốn chủ.', 'l51'],
    ['Dòng tiền tự do cho doanh nghiệp', 'FCFF', 'Dòng tiền dành cho cả chủ nợ và cổ đông.', 'l52'],
    ['Giá trị cuối kỳ', 'Terminal value (TV)', 'Giá trị của mọi dòng tiền sau giai đoạn dự phóng.', 'l52'],
    ['Giá trị doanh nghiệp', 'Enterprise value (EV)', 'Giá trị hoạt động kinh doanh, thuộc về cả chủ nợ và cổ đông.', 'l52'],
    ['Dòng tiền tự do cho chủ sở hữu', 'FCFE', 'Dòng tiền còn lại cho cổ đông sau nghĩa vụ nợ.', 'l53'],
    ['Mô hình chiết khấu cổ tức', 'Dividend discount model (DDM)', 'Giá trị cổ phiếu = PV các khoản cổ tức tương lai.', 'l53'],
    ['Hệ số giá trên lợi nhuận', 'P/E', 'Giá cổ phiếu / EPS.', 'l54'],
    ['Hệ số giá trên giá trị sổ sách', 'P/B', 'Giá cổ phiếu / Giá trị sổ sách mỗi cổ phiếu.', 'l54'],
    ['Biên an toàn', 'Margin of safety', '(Giá trị nội tại − Giá) / Giá trị nội tại.', 'l55'],
    ['Định giá ngược', 'Reverse DCF', 'Suy ra giả định thị trường đang kỳ vọng từ giá hiện tại.', 'l55'],
    ['Đường trung bình động', 'Moving average (SMA/EMA)', 'Trung bình giá n phiên gần nhất.', 'l61'],
    ['Hỗ trợ / kháng cự', 'Support / resistance', 'Vùng giá nơi cầu/cung từng đủ mạnh để chặn xu hướng.', 'l61'],
    ['Chỉ số sức mạnh tương đối', 'RSI', 'Chỉ báo động lượng 0–100 của Wilder.', 'l62'],
    ['Biên độ dao động thực trung bình', 'ATR', 'Trung bình biên độ dao động thực; đo biến động.', 'l62'],
    ['Thiên lệch nhìn trước', 'Look-ahead bias', 'Dùng thông tin chưa có tại thời điểm quyết định.', 'l63'],
    ['Thiên lệch sống sót', 'Survivorship bias', 'Chỉ xét các đối tượng còn tồn tại, bỏ qua đối tượng đã biến mất.', 'l63'],
    ['Quá khớp', 'Overfitting', 'Mô hình khớp nhiễu quá khứ, kém hiệu quả ngoài mẫu.', 'l63'],
    ['Tương quan', 'Correlation (ρ)', 'Mức cùng chiều của hai chuỗi lợi suất, từ −1 đến 1.', 'l71'],
    ['Rủi ro hệ thống', 'Systematic risk', 'Rủi ro thị trường, không loại bỏ được bằng đa dạng hóa.', 'l71'],
    ['Đường biên hiệu quả', 'Efficient frontier', 'Tập danh mục có lợi suất cao nhất ở mỗi mức rủi ro.', 'l71'],
    ['Lợi suất theo thời gian', 'Time-weighted return (TWR)', 'Lợi suất loại bỏ ảnh hưởng dòng tiền nạp/rút.', 'l72'],
    ['Lợi suất theo tiền', 'Money-weighted return (MWR)', 'IRR của dòng tiền nhà đầu tư.', 'l72'],
    ['Hệ số Sharpe', 'Sharpe ratio', '(Rp − Rf)/σp.', 'l72'],
    ['Giá trị chịu rủi ro', 'Value at Risk (VaR)', 'Mức lỗ chỉ bị vượt với xác suất cho trước trong khoảng thời gian cho trước.', 'l72'],
    ['Phân tích đóng góp', 'Performance attribution (Brinson)', 'Tách chênh lệch so với chỉ số thành phân bổ, lựa chọn, tương tác.', 'l72'],
    ['Lợi suất đáo hạn', 'Yield to maturity (YTM)', 'Lãi suất làm PV dòng tiền trái phiếu bằng giá.', 'l73'],
    ['Thời lượng điều chỉnh', 'Modified duration', '% thay đổi giá xấp xỉ khi lợi suất đổi 1 điểm %.', 'l73'],
    ['Bản chính sách đầu tư', 'Investment policy statement (IPS)', 'Văn bản mục tiêu, ràng buộc và chiến lược đầu tư của khách hàng.', 'l81'],
    ['Xung đột lợi ích', 'Conflict of interest', 'Tình huống lợi ích cá nhân có thể ảnh hưởng tính khách quan.', 'l82'],
    ['Thông tin nội bộ', 'Material non-public information', 'Thông tin quan trọng chưa công bố, có thể ảnh hưởng giá.', 'l82'],
  ];

  const BY = {}; L.forEach((l, i) => { l.i = i; BY[l.id] = l; });
  /* Chấm một câu tính toán: đổi đáp án engine sang đơn vị hiển thị rồi so sai số. */
  function parseNum(s) {
    s = String(s == null ? '' : s).trim().replace(/\s/g, '').replace(/%$/, '').replace(/−/g, '-');
    if (!s) return NaN;
    if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else if (s.includes(',')) s = s.replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN;
  }
  const shown = (q) => { const v = q.num(); return q.unit === '%' ? v * 100 : v; };
  function grade(q, answer) {
    if (q.o) return { ok: +answer === q.a, expect: q.o[q.a] };
    const exp = shown(q), got = parseNum(answer), tol = q.tol != null ? q.tol : Math.max(1e-9, Math.abs(exp) * 0.005);
    return { ok: Number.isFinite(got) && Math.abs(got - exp) <= tol + 1e-12, expect: exp, got };
  }

  // ===================== Bài tập trên BCTC (v3.8.0) =====================
  /* Bài tập chạy trên chính BCTC người dùng đã nhập (hoặc DEMO, có nhãn). Đáp án = Calculation Engine
   * (E.ratios.computeAll) trên đúng kỳ được chọn; dữ liệu đề bài = các đầu vào (inputs) của chính CalcResult đó,
   * nên đề và đáp án luôn khớp. Không chứa số liệu doanh nghiệp nào gõ sẵn. */
  const EX_LV = [
    { id: 1, name: 'Mức 1 — Đọc báo cáo', aim: 'Tính các chỉ số trực tiếp từ một kỳ: biên lợi nhuận, tăng trưởng, thanh khoản, đòn bẩy.' },
    { id: 2, name: 'Mức 2 — Sinh lời và dòng tiền', aim: 'Dùng số bình quân đầu kỳ – cuối kỳ; đối chiếu lợi nhuận với dòng tiền.' },
    { id: 3, name: 'Mức 3 — Hiệu quả hoạt động và DuPont', aim: 'Chu kỳ tiền mặt, phân tích DuPont, nợ ròng/EBITDA, tỷ lệ dồn tích.' },
  ];
  // [mã chỉ số engine, mức, bài học liên quan]
  const EXERCISES = [
    ['gpm', 1, 'l23'], ['npm', 1, 'l23'], ['g_revenue', 1, 'l23'], ['current', 1, 'l32'], ['quick', 1, 'l32'], ['de', 1, 'l32'],
    ['roa', 2, 'l31'], ['roe', 2, 'l31'], ['icr', 2, 'l32'], ['liabAssets', 2, 'l22'], ['cfoNi', 2, 'l34'],
    ['dso', 3, 'l33'], ['dio', 3, 'l33'], ['dpo', 3, 'l33'], ['ccc', 3, 'l33'], ['assetTurn', 3, 'l31'], ['finLev', 3, 'l31'], ['dupont', 3, 'l31'], ['ndEbitda', 3, 'l32'], ['accrual', 3, 'l34'],
  ].map(([key, lv, lesson]) => ({ key, lv, lesson }));
  /* Bộ bài cho kỳ thứ i của doanh nghiệp: [{ key, lv, lesson, r (CalcResult kỳ i), prev (CalcResult kỳ i−1 hoặc null) }] */
  function exercisesFor(co, i) {
    if (!co || !co.periods || !co.periods[i]) return [];
    const all = E().ratios.computeAll(co.periods);
    return EXERCISES.map((x) => Object.assign({}, x, { r: all[i][x.key], prev: i > 0 ? all[i - 1][x.key] : null }));
  }
  /* Sai số cho phép theo đơn vị hiển thị: % → 0,1 điểm %; ngày → 0,5 ngày; lần/vòng → 1% tương đối (tối thiểu 0,01). */
  const exUnit = (r) => (r.unit === '%' ? '%' : r.unit || '');
  const exShown = (r) => (r.unit === '%' ? r.value * 100 : r.value);
  const exTol = (r) => (r.unit === '%' ? 0.1 : r.unit === 'ngày' ? 0.5 : Math.max(0.01, Math.abs(r.value) * 0.01));
  function gradeEx(r, answer) {
    if (!r || !r.valid) return { ok: false, skip: true };
    const exp = exShown(r), got = parseNum(answer);
    return { ok: Number.isFinite(got) && Math.abs(got - exp) <= exTol(r) + 1e-12, expect: exp, got, tol: exTol(r) };
  }

  // ===================== Học cấp tốc 8 buổi (v3.11.0) =====================
  /* Lịch học rút gọn cho người muốn bắt tay đọc BCTC và phân tích một cổ phiếu sau 8 buổi (≈ 3 tuần, 3 buổi/tuần),
   * cộng 2 buổi mở rộng tùy chọn. Không có nội dung mới: mỗi buổi ghép bài học sẵn có (lessons), việc làm trên trang (go),
   * mức bài tập BCTC (exLv) và câu hỏi cho "mã học tập" của bạn (mine) — cộng dồn thành phiếu phân tích 1 trang ở buổi 8.
   * Không chứa số liệu doanh nghiệp. practice = số phút thực hành trên trang. */
  const COURSE = [
    { id: 'b1', t: 'Cổ phiếu là gì và tiền lời đến từ đâu', lessons: ['l14', 'l13'], practice: 35,
      goal: ['Hiểu mua cổ phiếu là mua một phần doanh nghiệp, lời đến từ cổ tức và chênh lệch giá', 'Biết thị trường Việt Nam vận hành ra sao: sàn, lệnh, biên độ giá', 'Tính được lợi suất và hiểu rủi ro là mức dao động của lợi suất'],
      keys: ['Dài hạn, giá cổ phiếu đi theo lợi nhuận và dòng tiền của doanh nghiệp; ngắn hạn, giá đi theo cung cầu và tâm lý.', 'Tổng lợi suất = (giá cuối − giá đầu + cổ tức nhận được) / giá đầu.', 'Muốn lợi suất kỳ vọng cao hơn thì phải chấp nhận rủi ro cao hơn — không có khoản lời chắc chắn.'],
      go: [['Xem tổng quan thị trường', 'overview'], ['Tính thử lợi suất', 'tools']],
      mine: ['Mã cổ phiếu, sàn niêm yết, ngành.', 'Doanh nghiệp bán sản phẩm/dịch vụ gì, cho ai? (viết 2–3 câu bằng lời của bạn)', 'Vì sao bạn chọn doanh nghiệp này để học?'],
      out: 'Chọn được một "mã học tập" — nên là doanh nghiệp có sản phẩm bạn hiểu — để dùng xuyên suốt 8 buổi.' },
    { id: 'b2', t: 'Bức tranh báo cáo tài chính và Bảng cân đối kế toán', lessons: ['l21', 'l22'], practice: 40, exLv: 1,
      goal: ['Biết bộ BCTC gồm những báo cáo nào và chúng nối với nhau ra sao', 'Đọc được Bảng cân đối: tiền đang nằm ở đâu, tiền từ đâu đến', 'Đưa BCTC thật của mã học tập vào trang'],
      keys: ['Bảng cân đối là ảnh chụp tại một ngày; Kết quả kinh doanh và Lưu chuyển tiền tệ là "phim" của cả năm.', 'Tài sản = Nợ phải trả + Vốn chủ sở hữu: vế trái cho biết tiền đang nằm ở đâu, vế phải cho biết tiền từ đâu đến.', 'Dùng BCTC năm đã kiểm toán, ưu tiên hợp nhất; đọc ý kiến kiểm toán trước khi đọc số.'],
      go: [['Hướng dẫn dán BCTC', 'intake', 'guide'], ['Dán BCTC mã học tập', 'intake'], ['Xem BCTC đã nhập', 'research', 'fs']],
      mine: ['Ý kiến kiểm toán: chấp nhận toàn phần hay có ngoại trừ/lưu ý?', 'Ba khoản tài sản lớn nhất là gì (tiền, phải thu, tồn kho, tài sản cố định…)? Có hợp với ngành không?', 'Tổng tài sản 3 năm tăng hay giảm, tăng nhờ vay nợ hay nhờ vốn chủ (lợi nhuận giữ lại, phát hành)?'],
      out: 'BCTC 3 năm gần nhất của mã học tập đã nằm trong trang và làm được bài tập Mức 1 phần thanh khoản, đòn bẩy.' },
    { id: 'b3', t: 'Kết quả kinh doanh và dòng tiền', lessons: ['l23', 'l24'], practice: 40, exLv: 1,
      goal: ['Đọc Báo cáo kết quả kinh doanh từ doanh thu đến lợi nhuận sau thuế', 'Đọc ba dòng tiền: kinh doanh, đầu tư, tài chính', 'Phân biệt lợi nhuận trên giấy và tiền thật'],
      keys: ['Doanh thu là phần chảy vào, lợi nhuận là phần còn lại, dòng tiền là phần thật sự về két.', 'Biên lợi nhuận gộp cho thấy sức mạnh giá bán; biên ròng cho thấy sau mọi chi phí còn lại bao nhiêu.', 'Lợi nhuận tăng mà dòng tiền kinh doanh âm nhiều năm liền là tín hiệu phải soi kỹ.'],
      go: [['Xem BCTC đã nhập', 'research', 'fs']],
      mine: ['Doanh thu và lợi nhuận sau thuế tăng bao nhiêu % mỗi năm?', 'Biên lợi nhuận gộp đang mở rộng hay thu hẹp? Vì sao (giá bán, giá vốn)?', 'Dòng tiền kinh doanh có cùng chiều với lợi nhuận không? Tiền đang được dùng để đầu tư, trả nợ hay chia cổ tức?'],
      out: 'Làm xong bài tập Mức 1 trên mã học tập, đạt từ 80% trở lên.' },
    { id: 'b4', t: 'Doanh nghiệp sinh lời tốt không? ROE, ROA và DuPont', lessons: ['l31'], practice: 45, exLv: 2,
      goal: ['Tính và hiểu ROE, ROA trên số bình quân', 'Tách ROE bằng DuPont để biết lợi nhuận đến từ đâu', 'So sánh với doanh nghiệp cùng ngành'],
      keys: ['ROE = Lợi nhuận sau thuế / Vốn chủ sở hữu bình quân: 100 đồng vốn của cổ đông sinh ra bao nhiêu đồng lãi.', 'DuPont: ROE = biên lợi nhuận ròng × vòng quay tài sản × đòn bẩy tài chính — ROE cao nhờ bán có lãi, nhờ bán nhiều hay nhờ vay?', 'So ROE với doanh nghiệp cùng ngành và với chi phí vốn của cổ đông, không so với ngành khác.'],
      go: [['Phân tích cơ bản mã học tập', 'research', 'fa'], ['So sánh cùng ngành', 'research', 'peers']],
      mine: ['ROE và ROA 3 năm là bao nhiêu, xu hướng ra sao?', 'Trong DuPont, yếu tố nào đóng góp nhiều nhất vào ROE? Có phụ thuộc vào vay nợ không?', 'So với 2–3 doanh nghiệp cùng ngành thì cao hay thấp?'],
      out: 'Làm xong bài tập Mức 2 và giải thích được ROE của mã học tập bằng một câu.' },
    { id: 'b5', t: 'An toàn tài chính và hiệu quả vận hành', lessons: ['l32', 'l33'], practice: 40, exLv: 3,
      goal: ['Đánh giá khả năng trả nợ ngắn hạn và gánh nặng nợ vay', 'Hiểu vòng quay phải thu, tồn kho, phải trả và chu kỳ tiền mặt', 'Nhận ra doanh nghiệp đang phải ứng vốn nhiều hay ít'],
      keys: ['Thanh toán hiện hành = Tài sản ngắn hạn / Nợ ngắn hạn; thanh toán nhanh bỏ tồn kho ra khỏi tử số.', 'Nợ vay ròng / EBITDA (bao nhiêu năm lợi nhuận hoạt động để trả hết nợ) và EBIT / chi phí lãi vay cho biết gánh nợ nặng hay nhẹ.', 'Chu kỳ tiền mặt = số ngày thu tiền + số ngày tồn kho − số ngày trả tiền: càng ngắn, doanh nghiệp càng ít phải ứng vốn.'],
      go: [['Phân tích cơ bản mã học tập', 'research', 'fa'], ['Xem rủi ro', 'research', 'risk']],
      mine: ['Doanh nghiệp có đủ tài sản ngắn hạn để trả nợ ngắn hạn không?', 'Nợ vay ròng / EBITDA là bao nhiêu? Lãi vay được lợi nhuận hoạt động bao phủ mấy lần?', 'Chu kỳ tiền mặt dài ra hay ngắn lại, do khoản nào (phải thu, tồn kho hay phải trả)?'],
      out: 'Làm xong bài tập Mức 3 trên mã học tập.' },
    { id: 'b6', t: 'Soi chất lượng lợi nhuận và mô hình kinh doanh', lessons: ['l34', 'l43'], practice: 35,
      goal: ['Kiểm tra lợi nhuận có được dòng tiền xác nhận không', 'Nhận diện các dấu hiệu cảnh báo thường gặp trên BCTC', 'Mô tả doanh nghiệp kiếm tiền thế nào và lợi thế cạnh tranh là gì'],
      keys: ['Lợi nhuận tốt phải đi cùng tiền: theo dõi dòng tiền kinh doanh / lợi nhuận và tỷ lệ dồn tích qua nhiều năm.', 'Cần soi khi: phải thu, tồn kho tăng nhanh hơn doanh thu; lợi nhuận khác chiếm phần lớn; nhiều giao dịch với bên liên quan; đổi kiểm toán hoặc có ý kiến ngoại trừ.', 'Lợi thế cạnh tranh (thương hiệu, chi phí thấp, chi phí chuyển đổi, mạng lưới, giấy phép) giải thích vì sao biên lợi nhuận bền được.'],
      go: [['Xem rủi ro', 'research', 'risk'], ['Mô hình kinh doanh', 'research', 'biz'], ['Phân tích ngành', 'industry']],
      mine: ['Lợi nhuận 3 năm có được dòng tiền kinh doanh xác nhận không?', 'Có khoản mục bất thường nào (lợi nhuận khác, phải thu bên liên quan, tồn kho tăng vọt)?', 'Doanh nghiệp kiếm tiền bằng cách nào, lợi thế là gì, đối thủ chính là ai?'],
      out: 'Danh sách 3 điểm mạnh và 3 rủi ro của mã học tập, mỗi ý có số liệu đi kèm.' },
    { id: 'b7', t: 'Định giá nhanh: P/E, P/B và biên an toàn', lessons: ['l54', 'l55'], practice: 40,
      goal: ['Dùng P/E, P/B, EV/EBITDA đúng cách', 'Định giá theo ba kịch bản xấu – cơ sở – tốt', 'Hiểu biên an toàn và vì sao định giá là một khoảng'],
      keys: ['P/E = giá / lợi nhuận mỗi cổ phần: trả bao nhiêu đồng cho 1 đồng lợi nhuận; P/B = giá / giá trị sổ sách mỗi cổ phần.', 'Bội số chỉ có nghĩa khi so cùng ngành, cùng giai đoạn, kèm tăng trưởng và ROE — P/E thấp chưa chắc là rẻ.', 'Định giá là một khoảng theo kịch bản, không phải một con số; chỉ nên cân nhắc khi giá thấp hơn giá trị đủ xa (biên an toàn).'],
      go: [['Định giá bằng bội số', 'valuation', 'mult'], ['So sánh cùng ngành', 'research', 'peers'], ['Kịch bản và độ nhạy', 'valuation', 'scen']],
      mine: ['P/E, P/B hiện tại so với cùng ngành và với lịch sử của chính doanh nghiệp?', 'Giá trị hợp lý theo kịch bản xấu – cơ sở – tốt là bao nhiêu? Giả định chính của từng kịch bản?', 'Giá thị trường hiện tại thấp hơn hay cao hơn giá trị cơ sở bao nhiêu %?'],
      out: 'Khoảng giá trị hợp lý theo 3 kịch bản cho mã học tập, có ghi giả định.' },
    { id: 'b8', t: 'Ghép lại: phân tích trọn vẹn một mã và viết nhận định 1 trang', lessons: ['l83', 'l82'], practice: 60,
      goal: ['Đi hết quy trình phân tích theo đúng trình tự', 'Viết nhận định ngắn, có số liệu và nguồn', 'Biết điều gì sẽ khiến mình đổi ý'],
      keys: ['Trình tự: hiểu doanh nghiệp → đọc BCTC → chỉ số → chất lượng lợi nhuận → định giá → rủi ro → kết luận.', 'Nhận định tốt nêu rõ giả định, nguồn số liệu và điều kiện khiến kết luận thay đổi.', 'Tách bạch dữ kiện với ý kiến; không cam kết lợi nhuận, không coi một con số định giá là chắc chắn.'],
      go: [['Quy trình phân tích', 'workflow'], ['Báo cáo nghiên cứu (xuất Word)', 'report']],
      mine: ['Kết luận trong 3 câu: doanh nghiệp tốt ở đâu, rủi ro chính là gì, giá hiện tại so với khoảng giá trị ra sao.', 'Ba điều cần theo dõi ở các kỳ báo cáo tới.', 'Điều gì xảy ra thì nhận định của bạn sai?'],
      out: 'Bản nhận định 1 trang về mã học tập (tự viết theo phiếu phân tích hoặc xuất từ Báo cáo nghiên cứu rồi sửa).' },
    { id: 'b9', opt: true, t: 'Mở rộng: định giá bằng dòng tiền chiết khấu (DCF)', lessons: ['l51', 'l52'], practice: 45,
      goal: ['Hiểu chi phí vốn (CAPM, WACC)', 'Dựng mô hình DCF – FCFF đơn giản', 'Đọc độ nhạy của kết quả'],
      keys: ['Giá trị doanh nghiệp = hiện giá các dòng tiền tự do tương lai, chiết khấu bằng WACC.', 'Giá trị cuối kỳ thường chiếm phần lớn kết quả: luôn kiểm tra tăng trưởng dài hạn g nhỏ hơn WACC và xem bảng độ nhạy.', 'Mô hình chỉ tốt bằng giả định: ghi rõ vì sao chọn tăng trưởng, biên lợi nhuận, WACC.'],
      go: [['Định giá DCF – FCFF', 'valuation', 'dcf'], ['Mô hình 3 báo cáo', 'valuation', 'model']],
      mine: ['Dòng tiền tự do 3 năm qua dương hay âm? Vì sao?', 'Giá trị DCF có nằm trong khoảng định giá bằng bội số ở buổi 7 không?'],
      out: 'Mô hình DCF của mã học tập kèm bảng độ nhạy WACC – g.' },
    { id: 'b10', opt: true, t: 'Mở rộng: thời điểm, kỷ luật và tâm lý đầu tư', lessons: ['l61', 'l84'], practice: 40,
      goal: ['Đọc xu hướng, hỗ trợ – kháng cự trên biểu đồ giá', 'Lập kế hoạch tỷ trọng và mức lỗ chấp nhận trước khi đầu tư', 'Nhận ra các thiên lệch tâm lý của chính mình'],
      keys: ['Phân tích kỹ thuật giúp chọn thời điểm và đặt điểm dừng lỗ, không thay cho hiểu doanh nghiệp.', 'Đặt trước tỷ trọng tối đa cho mỗi mã và mức lỗ chấp nhận được, rồi làm đúng như đã đặt.', 'Các thiên lệch hay gặp: tự tin thái quá, neo vào giá mua, sợ chốt lỗ, chạy theo đám đông.'],
      go: [['Biểu đồ kỹ thuật', 'technical'], ['Kiểm định chiến lược', 'backtest']],
      mine: ['Xu hướng giá hiện tại? Vùng hỗ trợ và kháng cự gần nhất?', 'Nếu bạn quyết định đầu tư: tỷ trọng bao nhiêu trong danh mục, mức lỗ nào thì dừng?'],
      out: 'Kế hoạch đầu tư cá nhân cho mã học tập: điều kiện vào, tỷ trọng, điểm dừng lỗ, lý do xem lại.' },
  ];
  const courseMin = (b) => b.lessons.reduce((a, id) => a + BY[id].min, 0) + b.practice;

  const api = { LEVELS, MODULES, LESSONS: L, BY, REFS, GLOSSARY, grade, parseNum, shown, PASS: 0.8, EX_LV, EXERCISES, exercisesFor, gradeEx, exShown, exTol, exUnit, COURSE, courseMin };
  NFT.curriculum = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
