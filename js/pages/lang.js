/* EN / VI switch (button .lang-toggle in the top-right combo, css/base/theme.css). The <head> script already set <html lang> before
   first paint (saved choice, else en). Static text: elements with data-i18n="key" get innerHTML from DICT[lang][key]; the English
   original is read from the page the first time, so DICT.en only needs keys whose English is NOT in the HTML.
   Text built by other scripts (chips, work cards, intro, experience quotes) listens for the "langchange" event on document
   and reads window.I18N.lang / I18N.t(key, fallback).
   Other pages (work/*.html) add their own copy via window.I18N_PAGE = { vi: {...} } loaded before this file;
   key 'page.title' there also switches document.title. */
(function () {
  'use strict';
  var root = document.documentElement, KEY = 'lang';
  var DICT = {
    vi: {
      'card.title': 'Kết nối với tôi nhé!',
      'about.note': 'Xin&nbsp;chào, mình là Việt&nbsp;Anh, Design&nbsp;Engineer&nbsp;Lead tại Hà&nbsp;Nội. Mình có 9&nbsp;năm kinh&nbsp;nghiệm ngành design, trong&nbsp;đó hơn&nbsp;5&nbsp;năm gần&nbsp;đây làm vị&nbsp;trí Product&nbsp;Design và Design&nbsp;Engineering. Hiện mình đang xây Design&nbsp;System và đưa AI vào quy&nbsp;trình làm&nbsp;việc của team&nbsp;product, để tăng&nbsp;năng&nbsp;suất cho cả&nbsp;team và rút&nbsp;ngắn đường từ thiết&nbsp;kế đến sản&nbsp;phẩm&nbsp;thật.',
      'about.hi1': 'Hêy! Cẩn thận,',
      'about.hi2': 'đang tới để',
      'about.design': 'thiết kế',
      'about.build': 'xây dựng',
      'about.ship': 'và ship bằng',
      'exp.now': 'nay',
      'cursor.mode': 'Bấm vào đây đổi chế độ thử xem',
      'intro.toast': 'Đã chuyển bộ gõ sang English (US)',
      'work.a.l2': 'Từ app tích điểm lên nền tảng lifestyle',
      'work.a.note': 'VinID khi đó là một super app tích điểm. Khi chuyển hướng thành cánh tay nối dài của hệ sinh thái Techcombank, OneU phải trông như một lifestyle app thời thượng',
      'work.b.l2': 'Nội dung cá nhân hoá bằng AI',
      'work.b.note': 'Kết nối với người dùng đúng lúc họ cần, một cách thông minh, tự động và linh hoạt hơn',
      'eng.a.desc': 'Nền tảng AI cho đội product. PO, BA, PM, designer và dev cùng làm việc với AI agent trên một nền tảng, từ research tới code.',
      'eng.a.open': 'Đọc tổng quan',
      'lock.msg': 'Sản phẩm chưa ra mắt nên phần chi tiết cần mật khẩu.',
      'lock.go': 'Mở khoá',
      'lock.err': 'Sai mật khẩu, thử lại nhé.',
      'lock.ph': 'Mật khẩu',
      'share.title': 'Chia sẻ trang này',
      'share.copy': 'Sao chép link',
      'share.copied': 'Đã sao chép',
      'chat.tools': 'Mình đang dọn dẹp lại mấy tool này, sẽ sớm đưa lên đây.',
      'chat.wf': 'Đây mới là bản tóm tắt thôi, phần chi tiết còn đang bảo mật nên mình sẽ chia sẻ sau.',
      'eng.b.desc': 'Mấy công cụ nho nhỏ, vui vui mình tự làm để làm việc năng suất hơn và mỗi ngày đỡ vất vả hơn.',
      'vapo.lead': 'Nền tảng AI-native cho cả đội product. PO, BA, PM, designer và dev cùng đi hết luồng làm sản phẩm với AI agent, từ research tới đo lường, ở cùng một chỗ.',
      'vapo.h1': 'Vấn đề',
      'vapo.problem': 'Kiến thức, quy trình và thông tin bị đứt gãy giữa các công cụ và giữa các vai trò. Figma, Confluence, Jira… mỗi thứ một nơi, kể cả khi từng thứ đã có AI riêng.',
      'vapo.h2': 'Sáu bước, một nền tảng',
      'vapo.s1': 'Research sản phẩm, research design trên app thật, research người dùng.',
      'vapo.s2': 'Concept nhanh để đi thử một luồng và kiểm chứng ý tưởng.',
      'vapo.s3': 'PRD và kế hoạch tháng; SRS viết trên Confluence tự đồng bộ về.',
      'vapo.s4': 'Prototype và luồng handoff cho dev; dựng và phát triển design system; soát màn hình theo tài liệu.',
      'vapo.s5': 'Dev xem handoff, đối chiếu bản build với thiết kế và commit code design system.',
      'vapo.s6': 'Kết quả sau khi ra mắt. Đang nằm trong roadmap.',
      'vapo.h3': 'Khác biệt ở đâu',
      'vapo.p1': 'Kiến thức của cả đội nằm một chỗ: tài liệu, quyết định, design system, thiết kế và luồng sản phẩm.',
      'vapo.p2': 'Best practice được viết thành quy trình để cả người lẫn AI cùng làm theo, và tốt dần lên cùng với đội.',
      'vapo.p3': 'Prototype sẵn sàng cho frontend, dựng từ code design system thật và luồng trong tài liệu dự án.',
      'vapo.p4': 'Tài liệu, thiết kế và code luôn khớp nhau, nên handoff chỉ cần review nhanh rồi commit.',
      'vapo.note': 'Vapo là sản phẩm nội bộ nên màn hình và số liệu tạm thời chưa công khai được. Case study đầy đủ sẽ sớm lên sóng.',
      "gsm.lead": "Trợ lý AI hội thoại trong app Green SM: một người bạn địa phương về ăn uống và văn hoá. Vài câu chat là có tư vấn, lịch trình, bàn, xe và thanh toán, tất cả trong một luồng.",
      "gsm.h1": "Vấn đề",
      "gsm.problem": "Đi từ “muốn đi chơi” tới “đã đến nơi” đang rời rạc. Review lẫn với quảng cáo, chưa công cụ nào xử lý được một yêu cầu thật (dịp gì, đi mấy người, ngân sách, kiêng gì), và chọn xong vẫn phải tự đặt bàn, gọi xe, trả tiền ở nhiều app. Du khách còn vướng rào cản tiếng Việt.",
      "gsm.h2": "Dành cho ai",
      "gsm.s1b": "Lãnh đạo",
      "gsm.s1": "Chọn đúng nhà hàng sang cho bữa tiếp khách hay ngày kỷ niệm, đặt bàn ít thao tác, không sợ chọn sai.",
      "gsm.s2b": "Du khách",
      "gsm.s2": "Ăn và chơi đúng chất địa phương trong vài ngày, bằng ngôn ngữ của mình, đúng tín ngưỡng và chế độ ăn.",
      "gsm.s3b": "Người trẻ",
      "gsm.s3": "Nhanh chóng chọn được quán ngon, giá hợp lý cho cả nhóm, có ảnh, gõ không dấu vẫn hiểu.",
      "gsm.h3": "Mình thiết kế gì",
      "gsm.p1": "Luồng chat từ ý định tới hành động: tư vấn, food tour hay culture tour, đặt bàn, đặt xe và thanh toán ngay trong chat, không phải rời cuộc trò chuyện.",
      "gsm.p2": "Đồ ăn và hội viên ngay trong chat: đặt món hay đặt lại món cũ, hỏi về một quán cụ thể, so sánh và xem tình trạng gói hội viên.",
      "gsm.p3": "Chăm sóc khách hàng trong chat cho khoảng 25 tình huống (khiếu nại cước, huỷ chuyến, quên đồ, sai lộ trình, SOS, hoàn tiền, hoá đơn VAT), mở từ Support Center, đơn hàng hay chuyến xe đang đi, cần thì chuyển sang nhân viên.",
      "gsm.p4": "Gợi ý 3–5 lựa chọn có lý do, so sánh cạnh nhau, hỏi lại tối đa hai câu.",
      "gsm.p5": "Đa ngôn ngữ, nói hoặc gõ, có mascot thân thiện, dựng trên AI Design System dùng chung.",
      "gsm.note": "GSM AI chưa ra mắt nên màn hình và chi tiết tạm thời chưa công khai được.",
      "dlg.soon": "Sắp ra mắt",
      "vpota.s1b": "Tư vấn",
      "vpota.s1": "Trả lời về địa điểm, ăn uống, thời điểm, dựa trên dữ liệu địa phương đã xác minh.",
      "vpota.s2b": "Lên lịch",
      "vpota.s2": "Từ một ý tưởng lỏng lẻo tới lịch trình từng ngày, lưu lại và sửa được.",
      "vpota.s3b": "Đặt dịch vụ",
      "vpota.s3": "Khách sạn, vé máy bay, vé vui chơi tìm ngay trong chat, có shortlist và khác biệt rõ ràng.",
      "vpota.s4b": "Trong chuyến",
      "vpota.s4": "Hỗ trợ tại chỗ, bằng ngôn ngữ của khách, không phải chờ người thật.",
      "vpota.s5b": "Sau chuyến",
      "vpota.s5": "Đổi, hoàn, huỷ, và lý do để quay lại cho chuyến sau.",
      "vpota.p1": "Trang chủ Pengo mở ra là thấy ngay chuyến đi: ô chat, thời tiết và chỗ lên lịch trình. Nhập điểm đến với số ngày là có kế hoạch từng ngày, lưu lại và sửa được.",
      "vpota.p2": "Đặt dịch vụ ngay trong chat: khách sạn, vé máy bay, tàu, vé vui chơi, sự kiện, golf, combo. Card sản phẩm và bảng so sánh theo một chuẩn chung, chọn 2 lựa chọn là so sánh cạnh nhau.",
      "vpota.p3": "Ưu đãi và đơn hàng khi khách hỏi: voucher áp dụng thẳng từ câu trả lời, ưu đãi riêng cho từng khách, VinClub, tra cứu đơn đã mua.",
      "vpota.p4": "Hỗ trợ trong chuyến đi: báo chuyến bay và giờ check-in, chỉ đường trong VinWonders, trợ lý ẩm thực đọc menu và gợi ý món, dịch hội thoại hai chiều trực tiếp.",
      "vpota.p5": "Chạy trên mobile và dạng copilot bên cạnh trên desktop, dựng trên AI Design System dùng chung, có lớp component riêng của VP-OTA và giọng UX writing của thương hiệu.",
      "vpota.lead": "Trợ lý du lịch trong app và website đặt dịch vụ của Vinpearl. Đi cùng khách suốt chuyến: ý tưởng, lịch trình, đặt dịch vụ, những ngày trên đường và cả sau chuyến đi.",
      "vpota.h1": "Vấn đề",
      "vpota.problem": "Khách bắt đầu từ một ý tưởng mơ hồ rồi phải mở cả chục tab mới ra được kế hoạch đặt được. Trợ lý AI lập lịch trình giúp việc đó nhanh hơn, nhưng nhanh chưa chắc đã giúp khách chọn tốt.",
      "vpota.h2": "Một trợ lý, cả chuyến đi",
      "vpota.h3": "Mình thiết kế gì",
      "vpota.note": "VP-OTA AI chưa ra mắt nên màn hình và số liệu tạm thời chưa công khai được.",
      "aids.s1b": "Base",
      "aids.s1": "Component rất cơ bản mọi brand dùng chung: button, text field, chip, dialog, sheet, menu, calendar. Cùng cấu trúc và API ở mọi nơi.",
      "aids.s2b": "Recipes",
      "aids.s2": "Phần brand làm từ Base: component đã gán vai trò, chọn sẵn option cho brand đó, cùng các khung layout như card.",
      "aids.s3b": "Snowflake",
      "aids.s3": "Component gắn với một ngữ cảnh: khách sạn, vé, chuyến xe; mang nội dung thật và dùng ở bất kỳ màn nào có ngữ cảnh đó.",
      "aids.p1": "Mỗi brand là một token mode: đổi mode là cùng một component mang màu, bo góc và font của brand đó.",
      "aids.p2": "Brand không bao giờ có bản sao component. Cần khác dáng thì: đổi token, chọn option có sẵn, hoặc thêm option mới đặt tên theo kiểu nhìn, không theo tên brand.",
      "aids.p3": "Một bộ quy ước cho mọi component: cùng tên prop, trạng thái và size, nên ít lựa chọn thừa và lựa chọn nào cũng đoán trước được.",
      "aids.p4": "Component nào cũng có doc ngắn cho cả người lẫn agent: nó là gì, khi nào dùng, khi nào không và dùng gì thay.",
      "aids.p5": "Prototype ra chất lượng sản phẩm: agent dựng từ code design system thật, nên thứ designer trình bày chính là thứ dev ship.",
      "aids.p6": "Code là chuẩn. Designer soát trên bản chạy thật, và handoff là code design system thật.",
      "aids.h1": "Vấn đề",
      "aids.problem": "Mỗi brand muốn chatbot của mình một kiểu, mỗi team tự làm bộ card, header và màn chat riêng. Không cái nào khớp nhau, không gì dùng chung được, và agent được nhờ dựng một màn thì không biết đâu mới là mảnh đúng.",
      "aids.h2": "Ba tầng",
      "aids.after": "Trên cùng là template, screen và flow. Import chỉ đi một chiều, từ dưới lên.",
      "aids.h3": "Khác biệt ở đâu",
      "aids.note": "Các sản phẩm dùng nó chưa ra mắt nên màn hình tạm thời chưa công khai được. Case study đầy đủ sẽ sớm lên sóng.",
      "aids.lead": "Một design system cho mọi chatbot AI mà khối của mình (AI Platform Center, VinSmart Future) làm, dựng từ con số 0 bằng code. Nó còn là nền móng cho thiết kế cùng AI: agent vibecode ra prototype chất lượng sản phẩm chỉ từ một mô tả, đúng component, đúng token, sẵn sàng handoff.",
      "eng.c.desc": "Một design system cho chatbot AI của mọi brand, chia ba tầng: Base › Recipes › Snowflake. Cũng là nền để AI vibecode ra prototype chất lượng sản phẩm.",
      'pg.kto': 'Từ 2025 <span class=\"pg-aside\">(riêng cái này thì còn mới)</span>',
      'pg.2021': 'Từ 2021',
      'pg.2020': 'Từ 2020',
      'tm.rel': 'Quan hệ',
      'tm.co': 'Công ty',
      'tm.time': 'Làm cùng nhau',
      'tm.r.manager': 'Quản lý trực tiếp',
      'tm.r.lead': 'Trưởng nhóm',
      'tm.r.colleague': 'Đồng nghiệp',
      'tm.r.partner': 'Cộng sự product',
      'tm.r.courselead': 'Phụ trách khóa học, cộng sự giáo trình',
      'tm.t.3y': '2022 → 2025 · 3 năm',
      'tm.t.now1': '2025 → nay · 1+ năm',
      'tm.t.now0': '2026 → nay',
      'tm.q1': 'Việt Anh nhận những bài toán còn lộn xộn, chưa thành hình rồi biến chúng thành những luồng rõ ràng để cả đội cùng bám theo. Việt Anh ngồi cùng kỹ sư, dám phản biện khi scope làm khổ người dùng, và ship những thứ thực sự kéo được số. Có dịp là tôi muốn làm cùng Việt Anh lần nữa ngay.',
      'tm.q2': 'Việt Anh nhìn ra cả hệ thống trước khi vẽ bất kỳ màn hình nào. Ở One Mount, Việt Anh dựng design system cho đợt làm mới OneU, và cả đội thôi đoán mò, bắt tay vào làm.',
      'tm.q3': 'Việt Anh không dừng ở những màn hình đẹp, mà thiết kế giải pháp trọn vẹn từ đầu đến cuối, mang lại giá trị thật cho người dùng. Hiểu biết sâu về AI cũng là điểm làm Việt Anh khác biệt, giúp tăng hiệu suất không chỉ cho đội thiết kế mà cho cả tổ chức.',
      'tm.q4': 'Việt Anh mang đến chiều sâu về chiến lược sản phẩm hiếm thấy ở một người dẫn dắt thiết kế. Ở VinSmart Future, Việt Anh định hình tầm nhìn sản phẩm từ sớm, kéo stakeholder về cùng những hành trình người dùng rõ ràng, và làm sát với đội kỹ thuật về tính khả thi, biến những ý tưởng còn mơ hồ thành sản phẩm ra mắt được rất nhanh.',
      'tm.q5a': 'Điều nổi bật nhất ở Việt Anh là tính thực tế: không học chỉ để biết, mà biết cách biến kiến thức thành ứng dụng thực tế và mang lại giá trị ngay cho công việc.',
      'tm.more': 'Xem thêm',
      'tm.less': 'Thu gọn',
      'tm.q5': 'Tôi luôn rất yên tâm mỗi khi giao việc cho Việt Anh, kể cả khi tôi chỉ đưa ra một định hướng chung. Việt Anh biết nhận trách nhiệm, chủ động tự tìm hiểu và tự xử lý đến từng chi tiết mà không cần kèm sát. Tư duy hướng mục tiêu, tính tò mò cùng tinh thần làm chủ cao khiến Việt Anh trở thành người tôi thực sự có thể tin cậy.'
    },
    en: {}
  };
  var PAGE = window.I18N_PAGE || {};
  Object.keys(PAGE).forEach(function (l) { DICT[l] = DICT[l] || {}; Object.keys(PAGE[l]).forEach(function (k) { DICT[l][k] = PAGE[l][k]; }); });
  if (DICT.vi['page.title']) DICT.en['page.title'] = document.title;
  var nodes = [].slice.call(document.querySelectorAll('[data-i18n]'));
  nodes.forEach(function (el) { DICT.en[el.dataset.i18n] = el.innerHTML; });
  var btn = document.querySelector('.lang-toggle');

  /* durations like "x2 years" / "1+ years" / "<1 year" */
  function dur(s) { return I18N.lang === 'vi' ? String(s).replace(/\byears?\b/g, 'năm') : s; }
  function t(key, fallback) { var d = DICT[I18N.lang] || {}; return key in d ? d[key] : key in DICT.en ? DICT.en[key] : fallback; }
  function apply(l) {
    root.lang = l; I18N.lang = l;
    nodes.forEach(function (el) { var v = t(el.dataset.i18n); if (v != null && el.innerHTML !== v) el.innerHTML = v; });
    if (DICT.en['page.title']) document.title = t('page.title');
    if (btn) btn.setAttribute('aria-label', l === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt');
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: l } }));
  }
  /* text added later (the unlocked dialogs, js/pages/engineer.js): register its data-i18n nodes and show them in the current language */
  function adopt(box) {
    [].forEach.call(box.querySelectorAll('[data-i18n]'), function (el) {
      if (!(el.dataset.i18n in DICT.en)) DICT.en[el.dataset.i18n] = el.innerHTML;
      nodes.push(el); var v = t(el.dataset.i18n); if (v != null) el.innerHTML = v;
    });
  }
  var I18N = window.I18N = { lang: 'en', t: t, dur: dur, dict: DICT, adopt: adopt };
  apply(root.lang === 'vi' ? 'vi' : 'en');
  if (btn) btn.addEventListener('click', function () {
    var l = I18N.lang === 'vi' ? 'en' : 'vi';
    apply(l);
    try { localStorage.setItem(KEY, l); } catch (e) {}
  });
})();
