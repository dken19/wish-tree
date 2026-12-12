<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Cây Ước Nguyện — bản đồ dự án nhanh

Trang chủ là **cây 3D treo điều ước (giấy đỏ)**, có gió + trời ngày/đêm theo giờ VN (nắng/mây/mưa random, không nút chuyển), đồng cỏ/bướm/chuồn chuồn/sương, bàn thư pháp để viết điều ước, hoạ tiết chim Lạc. Người dùng gửi điều ước → lọc từ → **người đăng nhập Google hiện NGAY (auto-approve) + thẻ ước lấp lánh** (`verified` từ `uid`, `components/ui/Sparkles`) (nút Facebook tạm ẩn), người ẩn danh vào hàng chờ duyệt tay → hiện trên cây. Mỗi điều ước có **số #N** (cấp lúc gửi, `meta/counters`) + giờ gửi; `/dieu-uoc` tìm theo #số/từ khoá (`keywords` bỏ dấu)/ngày; **bình luận + báo cáo + thả cảm xúc (tim / cỏ bốn lá / sao, `/api/reactions`, `components/ui/Reactions`) chỉ cho người đăng nhập**; admin có tab **Người dùng** (`/api/admin/users`: khoá/mở khoá qua Auth `disabled`, gỡ hết điều ước; đường ghi verify strict) (`/api/wishes/[id]/comments`, `/api/reports`, đủ 3 báo cáo → tự ẩn, admin xử lý tab "Bị báo cáo"). Đăng nhập qua Firebase Auth (`lib/auth.ts` + `AuthBridge` ghi `useScene.user`); server `/api/wishes` `verifyIdToken` mới đặt `approved` (KHÔNG tin client). Có **menu dock** (góc dưới-phải, `NavDock`, nút cuộn giấy ghi "MENU") chuyển nhanh: Viết · **Trải lòng** (kèm số bài, `stats.posts`) → **Gốc Cây Tâm Sự** (diễn đàn `/tam-su`: bài dài, ẩn danh tuỳ chọn, gắn kèm 1 điều ước, hồi âm + nhãn dán `lib/stickers`, "Ôm một cái", báo cáo, admin tab Tâm sự — `lib/forum`, `lib/forumServer`, `/api/forum/*`) · (Phòng ôn bài + Kỹ năng sống ĐÃ BỎ khỏi menu 11/2026; thiền viện không còn bấm được; route `/ky-nang` vẫn giữ) · **Góc xàm xí** (route `/xam-xi`, điều ước admin đánh dấu `status:'funny'` + `funnyNote` lí do không duyệt, giấu tên; gộp 2–6 tờ thành "bộ" ở collection `funnyCollections`) · **Điều ước của tôi** (route `/tai-khoan`, mở từ nút **hình người** `AccountButton` cạnh huy hiệu giờ — mục "của tôi" gồm cả Cây của tôi chỉ nằm ở đó, không trong dock; dock cũng không có "Về cây"): người đăng nhập xem ước của mình + tự đánh dấu `progress` **Đang cố gắng / Đã đạt được** (`/api/me/wishes`, chỉ chủ uid sửa; dấu "Đã đạt" hiện công khai) + **đính kèm 1 ảnh vào điều ước** (chỉ người đăng nhập, `lib/imageServer` nén WebP ≤1280px → Vercel Blob, `components/ui/WishPhoto`) + **đổi tên / ảnh đại diện** (`/api/me/profile`, ảnh nén WebP bằng sharp → Vercel Blob) + chọn **Công khai / Riêng tư** (`status:'private'` + `shareKey`, chỉ mở qua `/dieu-uoc/rieng/<key>`) · **Trang chi tiết** `/dieu-uoc/[no]` (ISR, metadata OG/Twitter + ảnh OG riêng mỗi ước; nút sao chép link/chia sẻ; ước người đăng nhập đẹp hơn + chủ nhân chọn **skin** `lib/wishSkins` + **khung** `lib/wishFrames`/`WishFrame`) · **Tất cả ước nguyện** (route `/dieu-uoc` — danh sách ước đã đăng, **phân trang ở server** `/api/wishes/list` + lọc theo chủ đề); cả hai route này (và giới thiệu/pháp lý/admin) KHÔNG mount Canvas, dùng `PageShell` + `app/pages.css` (trời đèn trời 4 mốc giờ VN, điều ước dạng vé số #N). **Không dùng emoji làm icon** — dùng `components/ui/Icon.tsx` (định hướng thiết kế: `PRODUCT.md`, skill Impeccable). **Trước khi sửa giao diện đọc skill dự án `.claude/skills/ux`** (gom hành động phụ vào menu, một tấm liền thay vì nhiều card, skeleton khi tải, mobile 360/390 + desktop 2 cột, quy trình chụp màn hình kiểm tra).

**Hành trình điều ước** (`lib/journey`, `lib/journeyServer`, `components/ui/WishJourney`, `/api/wishes/[id]/journey`): chủ ước chia ≤7 chặng + tích từng chặng ở trang chi tiết; người khác **Đồng hành** (`wishes/{id}/follows/{uid}` + `followCount`) → thông báo khi qua chặng / Đã đạt; ước đã thành có pháo giấy, tô vàng `stats.achieved` tờ trên cây và lên **Bảng Ước Thành** `/uoc-thanh` (menu dock).

**Cây của tôi** (`/cay-cua-toi`, `lib/grove`, `lib/groveServer`, `/api/groves/*`, `/api/me/code`): cây ước KÍN cho nhóm, mọi thứ cần đăng nhập; điều ước ở `groves/{gid}/wishes` (tách khỏi `wishes` công khai); xem = `uid ∈ memberUids`; vào bằng link mời (`?moi=`), hoặc lời mời qua email / mã người dùng 8 ký tự (`groveInvites`, phải bấm nhận). Lối vào ở menu nút hình người (`AccountButton`).

**Huy hiệu + nhiệm vụ** (`lib/badges`, `badges/{uid}`): Người Mở Lời cho 50 người đăng bài đầu tiên + 5 huy hiệu nhiệm vụ (đếm bằng `bumpStat`), hiện cạnh tên (chép `badge` lúc ghi) + trang cá nhân `BadgeQuests`.

**Thông báo** trong web: chuông `NotificationBell` ở mọi PageShell; trang chủ không có chuông riêng mà gom vào menu nút hình người `AccountButton` (số chưa đọc trên avatar, hook `useNotifications` + `NotificationPanel` dùng chung), server ghi `notifications` qua `lib/notify` khi có hồi âm/ôm/bình luận/cảm xúc; realtime qua doc nhỏ `notifyPing/{uid}` (người đăng nhập nghe bằng Firestore client nạp lười, `lib/notifyPing`), không poll.

**Cây chỉ để ngắm (đỡ phí đọc, 12/2026):** KHÔNG bấm tờ giấy để đọc nữa (đã gỡ `WishCard` + `/api/wishes/tree`); `WishPapers` treo đúng số tờ = `stats.approved` (`/api/stats`: tổng ước/tâm sự **lưu sẵn** ở `meta/counters` → 1 read, preload song song với JS; mọi đường đổi trạng thái phải `writeStats`, xem Gotchas; chặn trần 200/500), vị trí tất định theo thứ tự tờ; gửi ước đã duyệt → `bumpStats` thêm 1 tờ. Đọc ước ở `/dieu-uoc`. Giấy treo cây lắc trên GPU (`lib/paperMaterial`), ContactShadows chỉ vẽ vài khung đầu. **Giữ chân người đọc:** dải "Vừa treo" đáy trang chủ (`RecentTicker`, `/api/wishes/recent`), khối "Đọc tiếp" cuối trang chi tiết ước (`getWishMore`) và "Đọc thêm" cuối bài Trải lòng. Client chỉ dùng Firebase Auth + Firestore cho chuông, cả hai nạp lười (`lib/firebase.client`). Phòng Rừng Trúc / presence ĐÃ GỠ HẲN (12/2026); thiền viện trên núi chỉ trang trí.

**Stack:** Node.js **24 LTS** (`engines` trong package.json → Vercel dùng đúng bản; `.nvmrc`; CI `node-version: '24'`) · Next.js 16.4 (App Router, Turbopack) · React 19 · React Three Fiber v9 + drei + three 0.184 · Zustand · Firebase (client đọc Firestore, Admin SDK ghi/duyệt; KHÔNG dùng Firebase Storage vì cần Blaze) · Vercel Blob (ảnh, `@vercel/blob`, `BLOB_READ_WRITE_TOKEN`) · next/font · Vercel Analytics (`<Analytics />` ở `app/layout.tsx`).

**Nguyên tắc cốt lõi: KHÔNG được lag trên mobile.** Gió cỏ chạy GPU (vertex shader), mọi thứ instanced, số lượng giảm theo `useIsMobile()`, có `AdaptiveDpr`.

**Bám đất ("trọng lực" nhẹ):** vật đặt trên đất lấy Y từ `groundHeight(x,z)` (KHÔNG hardcode `y=0`), vật trên sườn nghiêng theo `slopeQuaternion(x,z,blend)` (`lib/terrain`); tính **1 lần lúc dựng cảnh** (bake vào instance), KHÔNG mỗi frame, KHÔNG dùng engine vật lí thật.

👉 **Đọc [ARCHITECTURE.md](ARCHITECTURE.md) để hiểu đầy đủ cấu trúc, luồng dữ liệu, và các "gotcha" trước khi sửa code.**

## ⚠️ QUY ƯỚC BẮT BUỘC: làm xong → cập nhật docs

**Mỗi khi hoàn thành một thay đổi, PHẢI cập nhật tài liệu tương ứng trong cùng lần làm đó** (đừng để docs lệch với code):
- Thêm/xoá/đổi tên file, component, route, lib → cập nhật **cây thư mục** trong `ARCHITECTURE.md`.
- Đổi luồng dữ liệu (điều ước/thời tiết/gió), mô hình Firestore, hoặc biến môi trường → cập nhật mục tương ứng trong `ARCHITECTURE.md`.
- Thêm "gotcha" mới (quirk, workaround, rule eslint tắt, mẹo hiệu năng) → thêm vào mục **Gotchas** của `ARCHITECTURE.md`.
- Đổi tính năng người dùng / cách chạy / deploy → cập nhật `README.md`.
- Đổi stack, lệnh, hoặc nguyên tắc lớn → cập nhật phần tóm tắt trong `AGENTS.md` này.

- Sửa `firestore.indexes.json` (hoặc thêm truy vấn Firestore cần composite index) → **tự chạy `npm run deploy:indexes` ngay**, không đợi nhắc, rồi kiểm tra index READY. Push code KHÔNG deploy index (thiếu index = truy vấn lỗi im lặng trên prod, vd `getWishMore`).

- Đổi tính năng người dùng / thêm trang công khai → cập nhật luôn **`lib/agentContent.ts`** (nguồn của `/llms.txt`, `/llms-full.txt`, bản Markdown cho AI agent qua `proxy.ts`).

Giữ docs ngắn gọn, đúng hiện trạng. Coi việc cập nhật docs là **một phần của Definition of Done**, không phải việc làm thêm.

Lệnh: `npm run dev` (cổng 3000) · `npm run build` · `npm run lint` · `npm run seed` (seed Firestore) · `npm run seed:mau` (ước mẫu Xuân Phong có ảnh) · `npm run deploy:indexes` (đẩy firestore.indexes.json lên prod). Cấu hình ở `.env.local` (mẫu: `.env.local.example`). Deploy: push `master` → Vercel tự deploy; CI ở `.github/workflows/ci.yml`.
