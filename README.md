# 🌳 Cây Ước Nguyện

Trang chủ là một **cây 3D** treo những tờ giấy đỏ ghi điều ước. Mỗi tờ là một điều ước (cây chỉ để ngắm, đọc ở `/dieu-uoc`); người dùng viết điều ước của riêng mình treo lên cây. Có hiệu ứng gió và **đổi cảnh theo thời tiết thật của Hà Nội**.

Xây bằng **Next.js (App Router) + React Three Fiber + Firebase Firestore**.

## Tính năng

- **Màn chờ**: chữ "Cây Ước Nguyện" thư pháp trên nền giấy dó, **đèn trời** lững lờ bay lên; tải xong thì **màu nước loang** (shader WebGL) mở dần ra cây 3D.
- Cây 3D low-poly, giấy/hoa dùng `InstancedMesh` (nhẹ trên mobile). Tờ ước có vân giấy dó + viền nhũ vàng + nét mực, lắc theo gió **trên GPU**; tán lá rung từng chùm, tối dần vào lõi và xuyên nắng khi nhìn ngược sáng.
- Đáy trang chủ có dải **Vừa treo** (`/api/wishes/recent`, cache 60s): lần lượt hiện vài điều ước mới nhất, bấm để đọc trang của ước đó.
- Cây treo **đúng số tờ = số điều ước đã duyệt** (`/api/stats`, tối đa 200 mobile / 500 máy tính) nhưng **không bấm đọc được** → trang chủ không tải nội dung ước nào (nhẹ + rẻ). Đọc ở `/dieu-uoc` (bấm huy hiệu số điều ước).
- Viết điều ước → lọc từ tục + chống spam (≥30 ký tự & 6 chữ, không gõ bừa; mỗi người cách ≥1 phút, ≤4 ước/giờ, ≤12/ngày, ước ngắn ≤3/ngày, không gửi trùng). **Đăng nhập Google → điều ước hiện NGAY (thêm 1 tờ trên cây)** (khỏi chờ duyệt, trừ ước có từ nhạy cảm như chết/ghét/tai nạn/tự tử thì vào hàng chờ đọc trước; **mỗi người chỉ treo 1 ước công khai một lúc** — muốn ước thêm thì cất Riêng tư hoặc chuyển ước cũ sang Riêng tư) và **thẻ ước lấp lánh** kèm tên người gửi viết thư pháp (không kèm ảnh); gửi ẩn danh → vào hàng chờ **duyệt** rồi mới hiện.
- Dưới tiêu đề có huy hiệu **số điều ước trên cây + số đang chờ duyệt** (cập nhật mỗi phút, `/api/stats` — số lưu sẵn, mỗi lần chỉ 1 lượt đọc Firestore); gửi ẩn danh sẽ được báo vị trí trong hàng chờ.
- Mỗi điều ước có **số thứ tự** (`#1`, `#888`…) và **ngày giờ gửi**; gửi xong được báo số của mình.
- **Tài khoản / Điều ước của tôi** (`/tai-khoan`, nút **hình người** cạnh huy hiệu giờ ở trang chủ, cùng menu với **Cây của tôi**): đăng nhập Google → xem mọi điều ước mình đã treo (kể cả chờ duyệt / không lên cây) và tự đánh dấu **Đang cố gắng** / **Đã đạt được**; điều ước đã đạt hiện dấu "Đã đạt" công khai trên cây và `/dieu-uoc`. Ước gửi ẩn danh không gắn tài khoản nên không hiện ở đây.
- **Hành trình điều ước + Bảng Ước Thành** (`/uoc-thanh`): ở trang riêng của điều ước (người đăng nhập), chủ ước chia ước thành tối đa 7 **chặng** và tích từng chặng khi xong; người khác bấm **Đồng hành** để nhận thông báo mỗi khi ước qua một chặng và khi ước **Đã đạt được**. Ước đã thành bắn pháo giấy ở trang riêng, tô vàng một tờ giấy trên cây và lên **Bảng Ước Thành**.
- **Cây của tôi** (`/cay-cua-toi`, cần đăng nhập): trồng một cây ước **kín** cho nhóm (lớp, gia đình, hội bạn, công ty). Thêm người bằng **link mời**, **email** hoặc **mã người dùng** 8 ký tự (hiện ở trang Cây của tôi và Điều ước của tôi); mời bằng email/mã là lời mời, người nhận bấm nhận mới vào. Trong cây có cây 3D low-poly trên đảo nổi, mỗi nhóm một dáng và màu lá riêng (kéo để xoay, bấm tờ để đọc); số liệu, Treo điều ước, Thành viên · Mời, Cài đặt nằm trong nút "…" cạnh tên cây, điều ước xem dạng băng trượt hoặc bấm "Xem tất cả" để xem danh sách. Chỉ thành viên đọc được điều ước trong cây; có thả tim, gỡ ước, rời cây; chủ cây đổi tên, đổi link mời, mời người ra, xoá cây. Lưu ý: mời bằng email chưa gửi thư, người được mời thấy lời mời khi đăng nhập bằng email đó.
- **Trang riêng cho từng điều ước** (`/dieu-uoc/888`): nút **Sao chép link** / Chia sẻ / Facebook; dán link vào Zalo, Messenger, Facebook, X… sẽ hiện **ảnh xem trước riêng** của điều ước. Điều ước của người đăng nhập có trang lấp lánh, chữ thư pháp và chủ nhân **chọn được giao diện** (Giấy đỏ, Trăng đêm, Hoa đào, Ngọc bích, Hoàng kim). Cuối trang có khối **Đọc tiếp**: ước liền trước / liền sau + vài ước cùng chủ đề. Bài Trải lòng cũng có **Đọc thêm** (bài cùng chủ đề) ở cuối.
- **Tất cả ước nguyện** (`/dieu-uoc`): **tìm theo số `#888` hoặc từ khoá** (không cần gõ dấu, tìm ngay khi gõ), lọc theo **chủ đề** / **ngày gửi**, sắp xếp mới/cũ nhất, **phân trang** ở server. Tab **Tình yêu** có lối sang trang **Se duyên** (web Mai Mối). Đèn trời trên nền các trang này chạm vào được (sáng bừng, bay vút lên) và **đổi kiểu theo chủ đề** đang xem; phía sau có núi, chùa, đồi sương, rặng thông đổi màu theo giờ, dịch nhẹ theo chuột và theo cuộn trang (cây/núi trồi lên, trăng lặn) (Tình yêu = trái tim hồng, Ước mơ = ngôi sao tím, Thi cử = đỏ son…).
- **Góc xàm xí** (`/xam-xi`): điều ước vui vui không treo lên cây; admin chọn bằng nút **Xàm xí…** trong `/admin` và ghi lí do không duyệt (hiện công khai, giấu tên người viết). Có thể **gộp 2–6 tờ liên quan thành một bộ** dùng **chung một lí do** hoặc **thêm tờ vào một bộ đã có** (nút “Thêm N tờ vào bộ này”, tối đa 6 tờ/bộ) (chọn được tờ ở mọi tab, tạo bộ là tờ tự sang Xàm xí; lí do riêng từng tờ không bắt buộc; tờ đã vào bộ chỉ hiện ở tab Bộ sưu tập, không lặp ở Từng tờ) — tab **Bộ sưu tập** ở `/xam-xi`.
- **Khung tờ ước** (người đăng nhập): ở trang điều ước chọn khung Trơn / Đông Sơn / Mây lành / Tre xanh / Chỉ thêu / Hoa sen (màu ăn theo giao diện); hiện ở trang chi tiết và danh sách `/dieu-uoc` (giao diện đổi màu thẻ/cuống vé). Điều ước dài thì cuộn trong thẻ, thanh cuộn hợp màu.
- **Điều ước mẫu**: #9 "Xuân Phong" (có ảnh chụp CC0 từ Wikimedia Commons, Trăng đêm + Mây lành) trong dữ liệu mẫu; đưa lên Firestore thật bằng `npm run seed:mau`.
- **Điều ước có ảnh** (chỉ người đăng nhập): đính kèm 1 ảnh khi viết, ảnh tự nén WebP (≤1280px) lưu Vercel Blob; hiện ở danh sách, trang điều ước (bấm để xem lớn).
- **Hồ sơ**: ở `/tai-khoan` đổi tên hiển thị + ảnh đại diện (ảnh tự nén WebP 256px, lưu Vercel Blob); tên/ảnh mới cập nhật luôn trên điều ước và bình luận cũ.
- **Điều ước riêng tư** (người đăng nhập): chọn "Riêng tư" khi viết hoặc đổi sau ở `/tai-khoan` / trang điều ước → không lên cây, không hiện danh sách/tìm kiếm, chỉ mở qua link bí mật `/dieu-uoc/rieng/<key>`.
- **Thả cảm xúc** (cần đăng nhập Google): tim, cỏ bốn lá may mắn, ngôi sao "sẽ thành" — ở danh sách `/dieu-uoc` và trang riêng của điều ước; chủ nhân thấy số cảm xúc ở `/tai-khoan`.
- **Quản lí người dùng** (`/admin` → Người dùng): tìm tài khoản, xem điều ước của từng người, **khoá / mở khoá** (người bị khoá không viết, bình luận, báo cáo, thả cảm xúc được), gỡ mọi điều ước đang treo của tài khoản spam.
- **Bình luận & báo cáo** (cần đăng nhập Google): bình luận động viên dưới mỗi điều ước (ở trang riêng `/dieu-uoc/<số>`; danh sách `/dieu-uoc` không có bình luận); tài khoản admin bình luận dưới tên **"Người giữ cây"** (đổi bằng env `ADMIN_DISPLAY_NAME`) kèm dấu triện + nhãn "Giữ cây"; báo cáo điều ước/bình luận xấu — đủ 3 tài khoản báo cáo thì tự ẩn chờ admin xem ở tab **⚑ Bị báo cáo** trong `/admin`.
- Trời trên cây: ngày/đêm theo giờ Việt Nam, ban ngày nắng/mây/mưa ngẫu nhiên (đổi sau 15 phút); huy hiệu góc phải hiện giờ Hà Nội.
- Cảnh cây (camera nhìn ngang tầm cây): vòm trời tự vẽ (mặt trời, trăng + sao về đêm), dãy núi đá vôi LIỀN MẠCH phủ rừng, bản làng + ruộng bậc thang trên cao nguyên (đèn nhà sáng về đêm), sương thung lũng, mây tích trôi; sáng tối theo hướng mặt trời, xa mờ dần theo phối cảnh khí quyển — màu đổi mượt theo nắng/mây/mưa/đêm. Xem thử thời tiết bằng `?wx=clear|cloud|rain|night`.
- Trang nội dung (Tất cả điều ước, Kỹ năng sống, Giới thiệu, pháp lý, admin): nền trời đèn trời đổi theo 4 mốc giờ VN (bình minh/trưa/hoàng hôn/đêm; xem thử bằng `?sky=dawn|day|dusk|night`), mỗi điều ước là một tấm vé có số #N + giờ gửi; đầu trang hiện số điều ước đang treo + đang chờ duyệt.
- Điều khiển camera orbit + pinch tự viết; tự xoay nhẹ khi rảnh.
- **Menu dock** (góc dưới-phải, nút "MENU"): Viết điều ước · **Trải lòng** (có số bài, mở Gốc Cây Tâm Sự) · **Tất cả ước nguyện** · **Bảng Ước Thành** · **Góc xàm xí**. Mục "của tôi" (Điều ước của tôi, Cây của tôi) nằm trong nút hình người. (Phòng ôn bài + Kỹ năng sống đã bỏ khỏi menu; ngôi đền trên núi chỉ còn trang trí.)
- **Gốc Cây Tâm Sự** (`/tam-su`): diễn đàn bài dài (≤15000 ký tự) theo chủ đề, **tối đa 3 ảnh mỗi bài, hiện dạng slide vuốt ngang**, **thanh định dạng** (đậm, nghiêng, tô sáng, trích dẫn, gạch đầu dòng + xem trước), bài **ghim** đầu trang (admin), đăng tên hoặc **ẩn danh**, nháp tự lưu, **gắn kèm 1 điều ước** (trang ước đó hiện thẻ **"Câu chuyện phía sau điều ước này"** dẫn ngược về bài; chọn ước đã treo hoặc viết mới; từ khung viết điều ước có lối "Kể câu chuyện trước rồi hãy ước" mang lời ước sang), hồi âm có **nhãn dán + biểu cảm**, nút **Ôm một cái**, báo cáo (3 lượt tự ẩn), "Bài của tôi" báo hồi âm mới; admin xử lý ở tab **Tâm sự**.
- **Thông báo** (trang chủ: trong menu nút hình người, số chưa đọc hiện trên avatar; các trang khác: chuông góc phải đầu trang): báo khi có người hồi âm, ôm bài, bình luận hoặc thả cảm xúc điều ước của bạn.
- **Huy hiệu + nhiệm vụ**: 50 người đầu tiên đăng bài nhận **Người Mở Lời** (CTA đầu trang Trải lòng có thanh suất còn lại); thêm 5 huy hiệu mở bằng nhiệm vụ (hồi âm, viết bài, bình luận, thả cảm xúc/ôm, treo ước). Huy hiệu hiện cạnh tên khi bình luận/hồi âm/đăng bài và trên trang cá nhân (kèm tiến độ từng nhiệm vụ).
- **Nhãn dán** (Ôm cái nào, Cố lên nha, Mong ước thành…) + biểu cảm nhanh trong bình luận điều ước và hồi âm.
- **Kỹ năng sống** (`/ky-nang`): trang dạy kỹ năng cơ bản cho học sinh theo 4 nhóm — **nấu nướng** (nấu cơm, luộc rau, mì trứng, an toàn bếp…), **trồng trọt** (rau mầm, giá đỗ, hành lá, rau ban công…), **chụp ảnh** (bố cục 1/3, ánh sáng, chụp điện thoại…) và **chăm sóc da** (rửa mặt, chống nắng, da mụn…). Mỗi bài có ảnh minh hoạ (Wikimedia Commons) + nguồn tham khảo uy tín (Wikipedia, không quảng cáo). Sửa nội dung ở `lib/skills.ts`.

## Cho AI agent / trợ lý AI

- `/llms.txt` (mục lục + **khi nào nên giới thiệu** trang này) và `/llms-full.txt` (bản đầy đủ) — sinh từ `lib/agentContent.ts`.
- Mọi trang trả **Markdown** khi gửi `Accept: text/markdown` (vd `curl -H 'Accept: text/markdown' https://cayuocnguyen.io.vn/dieu-uoc/1`), 404 cũng là Markdown.
- JSON-LD WebSite + Organization + WebApplication ở mọi trang, CreativeWork ở trang điều ước; trang Liên hệ `/lien-he`; `/about` `/contact` `/privacy` `/terms` chuyển về trang tiếng Việt.
- Kiểm tra mức sẵn sàng: `npx is-agentic cayuocnguyen.io.vn`.

## Bắt đầu

```bash
nvm use                            # Node 24 LTS (xem .nvmrc)
npm install
cp .env.local.example .env.local   # điền cấu hình Firebase (xem bên dưới)
npm run dev                        # http://localhost:3000
```

> Chưa cấu hình Firebase vẫn chạy được: cây hiển thị **8 điều ước mẫu**, nút "Viết điều ước" sẽ báo máy chủ chưa cấu hình lưu trữ.

## Cấu hình Firebase

1. Tạo project tại [Firebase Console](https://console.firebase.google.com), bật **Firestore**.
2. Lấy config web app → điền các biến `NEXT_PUBLIC_FIREBASE_*`.
3. Vào *Project settings > Service accounts > Generate new private key* → điền `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`.
4. (Tuỳ chọn) `ADMIN_EMAILS` — email Google được vào `/admin` (phân tách dấu phẩy; mặc định `khuctruonghuy2000@gmail.com`). `ADMIN_SECRET` vẫn dùng được làm mã dự phòng cho API.
5. Triển khai security rules: nội dung trong `firestore.rules` (client chỉ đọc doc chuông `notifyPing/{uid}` của chính mình — dữ liệu khác qua API; mọi ghi qua Admin SDK) và `storage.rules` (client không đọc/ghi Storage; upload chỉ qua API: đăng nhập, ≤4 MB, ≤10 ảnh/giờ, nén lại WebP). Deploy: `firebase deploy --only firestore:indexes,firestore:rules,storage --project <id>` (ảnh lưu ở **Vercel Blob**, không cần Firebase Storage/Blaze: Vercel > Storage > Create Blob store, nối vào project → có `BLOB_READ_WRITE_TOKEN`).
6. **Index cho trang "Tất cả ước nguyện"**: deploy `firestore.indexes.json` bằng `firebase deploy --only firestore:indexes --project <project-id>` (thêm `--account <email>` nếu CLI đăng nhập nhiều tài khoản), **hoặc** mở `/dieu-uoc` lần đầu rồi bấm link tạo index mà Firestore báo trong log server.

## Đăng nhập (tự đăng ngay, khỏi chờ duyệt)

Trong Firebase Console > **Authentication > Sign-in method**:

- Bật **Google**.
- (Tạm ẩn nút Facebook trong `Composer` vì provider chưa bật — muốn mở lại thì bật provider rồi thêm lại nút.) Bật **Facebook**: tạo một Facebook Developer App, dán **App ID** + **App secret** vào Console, rồi copy **OAuth redirect URI** mà Firebase hiển thị vào phần *Valid OAuth Redirect URIs* của Facebook App.
- **Authentication > Settings > Authorized domains**: thêm `localhost` và domain Vercel của bạn (nếu thiếu, đăng nhập báo `auth/unauthorized-domain`).

Không cần biến env mới — đăng nhập dùng lại config Firebase sẵn có; server xác minh ID token bằng Admin SDK trước khi cho điều ước hiện ngay.

## Duyệt điều ước (cho người gửi ẩn danh)

- Truy cập `/admin` → **Đăng nhập với Google** bằng email admin (trong `ADMIN_EMAILS`) là vào thẳng.
- Tab **Chờ duyệt / Đã duyệt / Đã bỏ / Tất cả** (kèm số lượng, phân trang 20/trang): xem lại mọi điều ước, ai gửi, lúc nào, ai duyệt.
- Nút **Duyệt** · **Bỏ** / **Gỡ khỏi cây** · **Đưa về chờ duyệt**. Điều ước của người đã đăng nhập tự duyệt (nhãn "đăng nhập · tự duyệt") nhưng vẫn gỡ được.

## Cấu trúc

- `components/three/*` — các phần của scene 3D (Tree, DecorPapers, WishPapers, Petals, Rain, CameraRig, SceneEnv…).
- `components/ui/*` — lớp giao diện (huy hiệu giờ + thời tiết, thẻ đọc, bảng viết, toast, loader, `PageShell` khung trang nội dung, `Icon` icon SVG).
- `lib/*` — themes, tree (hình học + anchor tất định), weather, profanity, firebase, wishes, **auth** (đăng nhập Google/Facebook).
- `app/api/*` — POST điều ước, bình luận, báo cáo, số đếm toàn trang (`stats`: ước + tâm sự, lưu sẵn ở `meta/counters`), **GET danh sách phân trang** (`wishes/list`), duyệt (admin).
- `app/dieu-uoc/*` — trang "Tất cả ước nguyện" (lọc + phân trang, không Canvas).
- `app/tai-khoan/*` — "Điều ước của tôi" (đăng nhập, đánh dấu tiến độ, không Canvas); API `app/api/me/wishes`.
- `app/xam-xi/*` — trang "Góc xàm xí" (điều ước status `funny` + lí do không duyệt).
- `app/gioi-thieu` — trang Giới thiệu (home page khai báo cho Google OAuth consent screen).
- `app/chinh-sach-bao-mat`, `app/dieu-khoan` — Chính sách bảo mật & Điều khoản (dùng cho Google OAuth consent screen; email liên hệ ở `components/ui/LegalPage.tsx`). Có link nhỏ dưới nút đăng nhập trong `Composer`.
- `store/useScene.ts` — state (Zustand).

## Mô hình dữ liệu (collection `wishes`)

```ts
{ text, theme, author?, uid?, status: 'pending'|'approved'|'rejected'|'funny'|'private', shareKey?, createdAt }
```

`uid` có khi điều ước được gửi bởi người đã đăng nhập (→ tự `approved`). `progress` (`trying`|`achieved`) + `achievedAt`: chính người viết tự đánh dấu ở `/tai-khoan`. `steps` (≤7 chặng `{t, done, at}`) + `followCount` (người đồng hành ở `wishes/{id}/follows/{uid}`): Hành trình điều ước.

Mỗi `theme` là một "zone" treo trên cây; vị trí từng tờ là **tất định** theo id (không nhảy giữa các lần load).
