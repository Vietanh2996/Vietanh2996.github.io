# Luật UI (nháp)

Bản nháp gom luật rút ra lúc làm, chờ tổng hợp và sắp xếp lại. Mỗi luật: làm gì, vì sao, kiểm thế nào.

## 1. iPhone: không để hộp cố định nào làm Safari tô đặc thanh địa chỉ

**Luật** (màn ≤767px, hộp `fixed` hoặc `sticky` chạm mép trên hoặc mép dưới màn hình)

- Hộp phải nhỏ hơn 90% màn ở **cả hai chiều**: rộng dưới 90% **và** cao dưới 90%.
- Cần phủ kín màn (nền chấm, lớp hiệu ứng, lớp con trỏ) thì hộp ghim để 0×0 với `overflow: visible`, phần nhìn thấy là con `absolute` tràn ra ngoài (như `.cursor-layer`, `.dot-pin`). Không dùng một lớp to, không ghép dải dọc cao hết màn.
- JS cần kích thước lớp đó thì đo phần con, không đo hộp 0×0.
- **Tính cả thứ tràn ra ngoài hộp.** Hộp ghim nhỏ, nằm giữa màn vẫn dính nếu có con (ảnh, bóng, chữ) tràn tới sát mép: Safari chạm trúng con rồi truy ngược lên hộp ghim.
- Khối cần ghim giữa màn khi cuộn thì vẫn dùng `sticky` (trình duyệt tự ghim nên mượt), nhưng hộp `sticky` để **rộng 0**, nội dung là con tràn ra ngoài (`.exp-pin` trong `css/base/mobile.css`). Đã thử và bỏ: ghim bằng `animation-timeline` (giật khi nội dung bên trong đổi liên tục, chỉ hợp với lớp nằm khuất sau thanh); phủ lớp trong suốt lên trên (Safari dò xuyên qua).
- Lớp phủ kín chỉ được có khi đang mở (hộp thoại, lớp tối nền); đóng thì `display: none`.
- Hai dải sau đồng hồ và sau thanh địa chỉ: Safari iOS 26 không vẽ hộp `fixed` / `sticky` vào đó, chỉ nội dung thường của trang mới lọt xuống. Nền muốn đứng yên mà vẫn chui sau thanh thì xếp hai lớp cùng một lưới (xem `.dot-grid` trong `css/base/mobile.css`):
  - lớp trên ghim bằng `sticky` 0×0, nền đặc: đây là lớp nhìn thấy, trình duyệt tự ghim nên không rung;
  - lớp dưới là khối thường chạy theo cuộn bằng `animation-timeline: scroll()`, chỉ lộ ra ở hai dải mà lớp trên bị cắt. Cách này hơi rung nên không dùng cho cả nền;
  - cả hai cao hơn màn 160px mỗi đầu, bọc trong khung `overflow: clip` cao bằng trang để không làm trang dài thêm.
- Safari trước 26.4 không có lớp dưới, hai dải là một màu trơn.
- Trang nào cũng phải có `viewport-fit=cover` trong thẻ viewport; thanh trên cùng cộng thêm `env(safe-area-inset-top)`.
- Quầng sáng hay bóng đổ của nút sát đáy phải nằm gọn phía trên mép đó.

**Vì sao**

Safari dò một điểm giữa mép trên và một điểm giữa mép dưới, cách mép khoảng 4px, bỏ qua `pointer-events: none`. Từ chỗ trúng nó đi ngược lên các thẻ cha, tìm hộp `fixed` / `sticky`:

| Hộp | Safari hiểu là | Kết quả |
|---|---|---|
| Rộng từ 90% | đầu trang / chân trang | tô đặc thanh |
| Hẹp nhưng cao từ 90% | thanh bên (sidebar) | tô đặc thanh |
| Nhỏ hơn 90% cả hai chiều | không phải | trang hiện xuyên qua thanh |

Với lớp phủ kín và thanh bên, Safari ưu tiên giữ màu đã tô trước đó, nên lỗi thường chỉ lộ ra sau khi cuộn một hồi.

Nguồn: hàm `fixedContainerEdges` trong [LocalFrameView.cpp của WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/LocalFrameView.cpp), đọc ngày 27/12/2026. Bản mới có miễn cho vài trường hợp (z-index âm, hộp cao hơn 105% màn); đừng dựa vào đó vì máy người xem chạy nhiều bản.

**Lần đã dính (27/12/2026):** nền chấm Home làm bằng hai dải `fixed` rộng 60%, cao 100%. Tưởng rộng dưới 90% là an toàn, nhưng cao hết màn nên bị coi là thanh bên. Lúc đáy màn còn thẻ hay chữ thì điểm dò trúng thẻ, chưa sao; cuộn tới chỗ đáy chỉ còn nền trống là thanh địa chỉ bị tô đặc.

**Dính tiếp cùng ngày:** thu nhỏ hộp `fixed` chỉ hết lỗi tô đặc, còn nền vẫn cụt ở đáy vì hộp `fixed` không được vẽ xuống đó. Cùng lúc, `body` còn giữ một lớp chấm dự phòng, nên hai dải trên dưới thấy chấm trôi trong khi giữa màn đứng yên.

**Lần thứ ba, ở Experience:** khung ghim `.exp-fit` chỉ cao khoảng 120px giữa màn nên tưởng an toàn, nhưng ảnh bên trong tràn xuống sát đáy, đúng giữa màn, và Safari coi cả khung là chân trang. Script kiểm cũ chỉ đo khung nên báo đạt nhầm; bản mới đo cả con bên trong.

**Kiểm**

1. Khổ điện thoại, chạy `await (await import('/scripts/check-safari-bars.js?' + Date.now())).default()`, phải ra `ok: true`.
2. Trên máy Mac, chạy `scripts/safari-bars.m` (cách chạy ghi ở đầu file): dùng WebKit thật, cuộn cả trang và in ra lúc nào thanh bị coi là đầu trang / chân trang. Đạt là chỉ có một dòng `edges=0 top=- bottom=-`.
3. Mở trên iPhone thật, cuộn từ đầu tới cuối rồi cuộn ngược lại. Phần nền sau thanh địa chỉ chỉ iPhone hoặc iOS Simulator mới hiện đúng.

## 2. Mọi chuyển đổi ẩn / hiện / đổi chỗ đều có blur

**Luật**

- Thứ gì ẩn hiện, thay nhau hoặc thu ra thu vào (icon, logo, avatar, chữ trong nút, menu, popup, thẻ) thì mờ đi cùng lúc với `opacity`: đang ẩn là nhoè, hiện ra thì nét dần. Lúc đi cũng blur, không chỉ lúc đến.
- Ba mức, lấy từ `css/base/tokens.css`:

| Token | Mức | Dùng cho |
|---|---|---|
| `--blur-swap` | 4px | icon, logo, avatar, chữ ngắn |
| `--blur-fold` | 6px | một mảnh của thanh khi thu ra thu vào |
| `--blur-panel` | 10px | menu, popup, thẻ, ảnh |

- Thời gian blur bằng hoặc dài hơn `opacity` một chút (khoảng 200–350ms), để nét lại sau cùng.
- Icon, logo, avatar thu lại thì `scale` vào tâm của chính nó, không cắt ngang từ trái sang phải.
- Đứng yên thì phải là `filter: none`. Không để blur chạy thường trực trên thanh cố định, vì làm cuộn bị giật.
- `prefers-reduced-motion`: đổi ngay, không blur.

**Không áp dụng:** hover đổi màu, thứ bám theo tay hoặc con trỏ, hoạt hình pixel (Clawd), hình minh hoạ chạy lặp trong case.

**Cách viết**

```css
.x          { opacity: 1; transition: opacity .2s ease, filter .3s ease; }
.x.is-off   { opacity: 0; filter: blur(var(--blur-swap)); }
```
