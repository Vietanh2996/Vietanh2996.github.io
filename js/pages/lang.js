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
      'pg.kto': 'Từ 2025 <span class=\"pg-aside\">(riêng cái này thì còn mới)</span>',
      'pg.2021': 'Từ 2021',
      'pg.2020': 'Từ 2020',
      'tm.rel': 'Quan hệ',
      'tm.co': 'Công ty',
      'tm.time': 'Làm cùng nhau',
      'tm.r.manager': 'Quản lý trực tiếp',
      'tm.r.lead': 'Trưởng nhóm',
      'tm.r.mate': 'Đồng đội',
      'tm.r.partner': 'Cộng sự product',
      'tm.r.lecturer': 'Đồng nghiệp giảng dạy',
      'tm.t.3y': '2022 → 2025 · 3 năm',
      'tm.t.now1': '2025 → nay · 1+ năm',
      'tm.t.now0': '2026 → nay',
      'tm.q1': 'Việt Anh nhận những bài toán còn lộn xộn, chưa thành hình rồi biến chúng thành những luồng rõ ràng để cả đội cùng bám theo. Anh ấy ngồi cùng kỹ sư, dám phản biện khi scope làm khổ người dùng, và ship những thứ thực sự kéo được số. Có dịp là tôi muốn làm cùng anh ấy lần nữa ngay.',
      'tm.q2': 'Việt Anh nhìn ra cả hệ thống trước khi vẽ bất kỳ màn hình nào. Ở One Mount, anh ấy dựng design system cho đợt làm mới OneU, và cả đội thôi đoán mò, bắt tay vào làm.',
      'tm.q3': 'Anh ấy không dừng ở mockup. Anh ấy làm cùng kỹ sư tới khi sản phẩm ra mắt, thẳng thắn khi có gì làm khổ người dùng và luôn là người đầu tiên xắn tay giúp.',
      'tm.q4': 'Việt Anh gánh được nhiều hơn một vai. Ở VSF, anh ấy pitch ý tưởng sản phẩm, dẫn stakeholder đi qua từng luồng và bàn giải pháp front-end với dev, nên cả nhóm cứ thế chạy mà không phải chờ ai.',
      'tm.q5': 'Tiêu chuẩn cao, cảm quan sản phẩm sắc. Trong lớp AI for Product Design, anh ấy dạy học viên cân bằng giữa điều người dùng cần, điều business muốn và điều đội thực sự làm được.'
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
  var I18N = window.I18N = { lang: 'en', t: t, dur: dur, dict: DICT };
  apply(root.lang === 'vi' ? 'vi' : 'en');
  if (btn) btn.addEventListener('click', function () {
    var l = I18N.lang === 'vi' ? 'en' : 'vi';
    apply(l);
    try { localStorage.setItem(KEY, l); } catch (e) {}
  });
})();
