---
name: ux
description: Quy ước trải nghiệm người dùng của Cây Ước Nguyện. Dùng TRƯỚC khi thêm/sửa bất kỳ giao diện nào (trang, khối, nút, menu, danh sách, trạng thái tải) và khi người dùng chê "xấu", "rời rạc", "khó nhìn", "giật", "nhiều nút quá". Gồm luật bố cục, menu, trạng thái tải, bình luận, mobile, và quy trình chụp màn hình kiểm tra.
---

# UX Cây Ước Nguyện

Người dùng phần lớn vào bằng **điện thoại**; trang phải nhẹ, gọn, đọc được ngay. Định hướng thẩm mỹ ở `PRODUCT.md`; khi làm việc thiết kế lớn (polish, critique, layout) thì gọi thêm skill `impeccable` (vd `/impeccable polish <file>`). Skill này là **luật riêng của dự án**, rút ra từ góp ý thật của chủ dự án — ưu tiên hơn thói quen chung.

## 1. Gom, đừng rải

- **Hành động phụ vào menu, không thành nút riêng.** Chỉ hành động CHÍNH của khối được làm nút nhìn thấy. Còn lại (sao chép link, Facebook, gửi qua ứng dụng, báo cáo, đổi chế độ xem, số liệu phụ) vào một menu.
  - Chia sẻ: dùng `components/ui/ShareMenu` (1 nút "Chia sẻ" → Sao chép link · Gửi qua ứng dụng · Facebook; mục phụ như Báo cáo truyền qua `children`).
  - Chế độ xem / số liệu cạnh tiêu đề trang: `components/ui/MoreMenu` (nút "…" của `PageShell`).
  - Báo cáo từng mục nhỏ (bình luận): `ReportButton compact` (icon cờ mờ), không phải chữ "Báo cáo" lặp lại.
- **Một tấm liền, không nhiều card rời.** Các phần thuộc cùng một chủ thể (vd dưới tờ ước: cảm xúc + chia sẻ, câu chuyện, bình luận, hành trình, tuỳ chỉnh) nằm trong MỘT tấm (`.wd-sheet`), ngăn bằng đường kẻ mảnh `1px var(--pg-line)`. Không card lồng card, không mỗi khối một bóng đổ.
- **Ít dùng → gập lại.** Bảng chỉ chủ nhân/admin dùng (tuỳ chỉnh giao diện, cài đặt) đặt trong `<details>` gập sẵn, có mũi tên, không chiếm chỗ người đọc.
- **Cảm xúc + bình luận ngay dưới nội dung chính.** Thứ tự đọc: nội dung → phản hồi (cảm xúc, chia sẻ) → bình luận → phần phụ. Gợi ý "Đọc tiếp" ở cuối (mobile) hoặc cột phải dính (desktop ≥1040px).

## 2. Desktop tận dụng chiều ngang

Trang chi tiết ≥1040px: lưới 2 cột (`.wd-layout`: nội dung ~580px + cột phụ 340px, `position: sticky`). Đừng để desktop là cột mobile 560px giữa màn hình trống. Cột phụ chứa nội dung gợi ý/điều hướng, không chứa hành động chính.

## 3. Không giật khi tải

- Chờ API → **skeleton** (`components/ui/Skeleton`: `TicketSkeleton`, `CommentSkeleton`, `CardGridSkeleton`, `BlockSkeleton`, `SkLine`), dựng đúng class thật để chiều cao gần khớp. KHÔNG dòng chữ "Đang tải…", KHÔNG trả `null` lúc đang tải (nội dung bên dưới sẽ bị đẩy).
- Đổi trang/bộ lọc → giữ danh sách cũ + `.is-stale` (mờ, chặn bấm) tới khi có dữ liệu mới; không xoá list.
- Lỗi → câu báo lỗi nói rõ chuyện gì + cách thử lại; khối phụ lỗi thì ẩn hẳn.

## 4. Danh sách dài vẫn dễ nhìn

- Bình luận/hồi âm: chỉ hiện vài mục mới nhất + "Xem N bình luận trước"; chữ dài thu gọn 5 dòng + "Xem thêm"; giờ tương đối ("5 phút", "hôm qua", đủ ngày giờ ở `title`); cột ảnh đại diện cố định (ảnh / chữ cái đầu / triện người giữ cây) để mọi dòng thẳng hàng.
- Danh sách trang: phân trang ở server, không tải hết.

## 5. Mobile là chính

- Kiểm tra ở **360px, 390px** và **1440px**. Hàng nút phải vừa 390px trên một dòng; dưới 380px được xuống dòng có chủ đích (không để chữ trong nút gãy đôi kiểu "May / mắn": `white-space: nowrap`).
- Nút chạm ≥ 38–44px. Menu bật lên không được tràn khỏi màn hình (neo mép phải khi nút ở phải, mép trái khi nút xuống hàng).
- Không lag: chỉ animate `transform`/`opacity`/`background-position`; mọi chuyển động tắt khi `prefers-reduced-motion`.

## 6. Bề mặt & chữ

- Không emoji làm icon — dùng `components/ui/Icon`. Một bộ icon, cùng nét.
- Không vạch màu một bên của khung bo góc (border-left màu): dùng nền tô + viền đủ 4 cạnh, hoặc icon dẫn đầu.
- Không nhãn nhỏ ("eyebrow") phía trên tiêu đề để trang trí.
- Màu theo biến `--pg-*` (tự sang tông tối ban đêm); trang có skin dùng `--wd-*`.
- Chữ bằng giọng của sản phẩm, tiếng Việt tự nhiên; nút nói rõ việc nó làm.

## 7. Quy trình kiểm tra (bắt buộc trước khi báo xong)

1. `npm run dev` đang chạy ở cổng 3000.
2. Chụp màn hình các cỡ: `~/.claude/skills/impeccable/scripts/impeccable shot http://localhost:3000/<trang> --viewport 360x760,390x844,1440x1000 --out <thư mục scratchpad>` rồi XEM ảnh. Trạng thái tải/menu mở thì dùng Playwright (chặn API bằng `page.route` để thấy skeleton, `page.click` để mở menu).
3. Ước mẫu (`seed-*`) ẩn bình luận → muốn xem bình luận thì dựng trang thử tạm rồi XOÁ ngay sau khi chụp.
4. `npx tsc --noEmit -p .` + `npm run lint`.
5. Cập nhật `ARCHITECTURE.md` (cây thư mục + Gotchas) theo quy ước trong `AGENTS.md`.
