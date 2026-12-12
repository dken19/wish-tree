# Kiến trúc — Cây Ước Nguyện

Tài liệu này giúp **phiên làm việc sau (người hoặc AI)** hiểu nhanh toàn bộ dự án trước khi sửa code.

## 1. Tổng quan

Website một trang: **cây 3D treo những tờ giấy điều ước**, có gió + thời tiết Hà Nội theo thời gian thực, cảnh nền thung lũng (đồi/núi/rừng/xóm nhà), đồng cỏ + cỏ lau + hoa vàng đung đưa, bướm/chuồn chuồn, giọt sương, và một **bàn thư pháp** để viết điều ước. Hoạ tiết **chim Lạc (Đông Sơn)** ở khung viết.

Luồng người dùng: chạm tờ giấy → đọc điều ước · chạm bàn thư pháp → mở khung viết → gửi → **lọc từ tục + hàng chờ duyệt** → admin duyệt ở `/admin` → điều ước hiện trên cây (lần tải trang sau; ước của chính mình hiện NGAY).

Có **menu dock** (góc dưới-phải, `NavDock`) để chuyển nhanh: Viết điều ước · Trải lòng · Tất cả ước · Bảng Ước Thành · Góc xàm xí (không có mục "Về cây" vì dock chỉ ở trang chủ). Mục "của tôi" (Điều ước của tôi, Cây của tôi) nằm trong nút hình người `AccountButton`. Route `/ky-nang` (Kỹ năng sống) vẫn còn nhưng không có lối vào từ menu.

Thiền viện trên đỉnh núi xa (`Monastery`) CHỈ để trang trí. Phòng Rừng Trúc (ôn bài, presence, bàn thờ) ĐÃ GỠ HẲN code 12/2026.

## 2. Stack & phiên bản (KHÁC training data — đọc kỹ)

- **Node.js 24 LTS** — khai báo `"engines": { "node": "24.x" }` (Vercel đọc field này, ghi đè cài đặt Node trong dashboard) + `.nvmrc` (local `nvm use`) + CI. Node 20 đã bị Vercel ngừng (10/2026); nâng tiếp lên 26 thì sửa cả 3 chỗ.
- **Next.js 16.4.6** (ghim chính xác; 16.2.x có lỗ hổng critical) (App Router, **Turbopack**), **React 19**, TypeScript
- **@react-three/fiber v9** + **@react-three/drei v10** + **three 0.184**
  - three 0.184: dùng `THREE.SRGBColorSpace` (KHÔNG phải `sRGBEncoding`), `gl.outputColorSpace`.
- **zustand v5** — state UI/scene
- **firebase v12** (client SDK đọc) + **firebase-admin v13** (server ghi/duyệt)
- **next/font** (Be Vietnam Pro = body, Playfair = phụ, **Dancing Script** = thư pháp tiêu đề/điều ước)

> Cây Canvas được nạp bằng `dynamic(() => import('./WishTreeCanvas'), { ssr: false })` trong **HomeClient.tsx** (client component) vì Three.js cần `window`.

## 3. Cây thư mục

```
proxy.ts               # (Next 16 = middleware cũ) CHỈ chạy khi header Accept chứa text/markdown (matcher `has`) -> rewrite /x sang /md/x cho AI agent; trình duyệt thường không qua proxy
app/
  layout.tsx           # fonts (next/font), metadata SEO đầy đủ (metadataBase, keywords Việt, OG/twitter title+desc, robots, canonical), JSON-LD @graph WebSite + Organization (contactPoint) + WebApplication (miễn phí) (cho Google + AI), viewport; class font lên <html>
  opengraph-image.tsx  # sinh ẢNH OG 1200×630 bằng next/og (ImageResponse): nền = ảnh chụp thật cảnh 3D (public/og/home-scene.jpg) + tên + tên miền căn GIỮA (vừa ô vuông 630 ở giữa); nhúng font app/_fonts (đủ dấu Việt)
  twitter-image.tsx    # re-export opengraph-image cho Twitter/X
  icon.png             # favicon 256×256 — logo (cây + thẻ ước đỏ + mặt trời vàng, vẽ bằng Codex) — thay favicon.ico mặc định của Vercel (đã xoá)
  apple-icon.png       # apple-touch-icon 180×180 cho màn hình chính iOS (cùng logo)
  _fonts/              # TTF Be Vietnam Pro (Regular/SemiBold) — font cho next/og, KHÔNG phải route (thư mục _ là private)
  robots.ts            # sinh /robots.txt (allow /, chặn /admin + /api/ + /tai-khoan, trỏ sitemap)
  sitemap.ts           # sinh /sitemap.xml (trang tĩnh + /lien-he + trang chi tiết ≤500 điều ước mới nhất), revalidate 1h
  llms.txt/route.ts    # /llms.txt cho AI agent (llmstxt.org): mô tả + "Khi nào nên giới thiệu" + mục lục + tóm tắt tiếng Anh — nội dung ở lib/agentContent
  llms-full.txt/route.ts # /llms-full.txt: bản đầy đủ (tính năng, kỹ năng sống, 20 điều ước mới nhất), revalidate 1h
  md/[[...path]]/route.ts # bản MARKDOWN của từng trang (Content-Type text/markdown, Vary: Accept; 404 cũng là Markdown) — proxy.ts rewrite tới đây
  lien-he/page.tsx     # Liên hệ (LegalPage, email CONTACT_EMAIL) — "trust page" cho Google/AI agent
  page.tsx             # server: chỉ render <HomeClient/>
  globals.css          # CSS trang chủ (overlay trên Canvas: brand, huy hiệu, Composer, NavDock, chim Lạc)
  pages.css            # CSS các trang nội dung KHÔNG Canvas (PageShell): trời 4 mốc + đèn trời, biến --pg-* (đêm tối), VÉ cuống|thân (.tk), nút/chip/tìm (.pg-*), bình luận (.wt-*), kỹ năng (.sk-*), văn bản (.pg-prose), admin (.adm-*)
  admin/page.tsx       # client: quản trị trong PageShell — đăng nhập Google (email admin), chip Chờ/Đã duyệt/Đã bỏ/Tất cả + Bị báo cáo, mỗi điều ước là 1 VÉ (#số, giờ, dấu mộc trạng thái) có nút Duyệt/Bỏ/Đưa về chờ ngay trên vé, phân trang
  admin/UsersPanel.tsx # tab "Người dùng": tìm email/tên/uid, lọc Đã khoá, xem điều ước của người đó, Khoá/Mở khoá, Gỡ mọi điều ước đang treo
  admin/ForumPanel.tsx # tab "Tâm sự": báo cáo bài/hồi âm + bài mới nhất (tên thật dù đăng ẩn danh) — Ẩn/Hiện lại/Bỏ qua
  admin/ReportsPanel.tsx # tab "Bị báo cáo": gộp báo cáo theo nội dung -> Gỡ/Ẩn hoặc Bỏ qua (hiện lại)
  ky-nang/
    page.tsx           # server: metadata + render <SkillsView/> (route /ky-nang, KHÔNG Canvas)
    SkillsView.tsx     # client (PageShell): chip 4 nhóm + mỗi kỹ năng là 1 VÉ <details> (cuống = thời gian + độ khó, thân = tên + mô tả) mở ra ẢNH + các bước + NGUỒN (lib/skills); ảnh hỏng tự ẩn
  gioi-thieu/page.tsx  # Giới thiệu (PageShell plainTitle — tiêu đề font thường cho người duyệt OAuth; tĩnh, không Canvas, không cần login) — là "Application home page" trên Google OAuth consent screen (Google bắt home page nêu tên app + mục đích + link privacy)
  chinh-sach-bao-mat/page.tsx # Chính sách bảo mật (tĩnh) — link Privacy policy của Google OAuth consent screen
  dieu-khoan/page.tsx  # Điều khoản sử dụng (tĩnh) — link Terms of service của consent screen
  tai-khoan/
    ProfileCard.tsx    # thẻ hồ sơ: ảnh đại diện (bấm đổi -> lib/imageResize thu nhỏ -> POST /api/me/profile) + Đổi tên (PATCH) + Dùng lại ảnh Google (DELETE) + Đăng xuất; xong gọi refreshAuthUser (token mới mang tên/ảnh mới)
    BadgeQuests.tsx    # huy hiệu + nhiệm vụ (huân chương 52px, chưa mở = xám; tiến độ; ≤520px tiến độ + link xuống dòng) — /api/me/badges; DEMO có số mẫu
    page.tsx, AccountView.tsx # "Điều ước của tôi" (+ nút Công khai/Riêng tư + Chép link riêng tư mỗi ước) (PageShell, noindex): watchAuth -> chưa đăng nhập = nút Google; đã đăng nhập = số đã viết/đang cố gắng/đã đạt + chip lọc + VÉ mỗi điều ước (trạng thái duyệt + nút 2 nấc Đang cố gắng/Đã đạt được, đổi lạc quan) -> /api/me/wishes. Dev chưa có Firebase: dữ liệu mẫu (DEMO, mốc giờ cố định cho khớp hydrate)
  dieu-uoc/
    page.tsx           # server (ISR 5 phút): metadata + <Suspense fallback=12 điều ước mới nhất dựng sẵn ở server (HTML đọc được không cần JS)><WishesView/></Suspense> (route /dieu-uoc, KHÔNG Canvas)
    WishesView.tsx     # client (PageShell, header chỉ có tiêu đề: không lead/stats/giờ); tab Tình yêu (theme=yeu) hiện SeDuyenCard; mỗi điều ước là 1 VÉ (cuống #số bấm để lọc + giờ gửi + dấu "Hôm nay", thân lời ước); BỘ LỌC GỌN 1 khung `.wf` (ô tìm #số/từ khoá TỰ TÌM khi gõ, debounce 450ms + router.replace; nút Ngày mở `showPicker()` của input date ẩn; nút Mới/Cũ bấm là đảo; nút Chủ đề `TopicFilter` bấm mới mở bảng chọn; "Bỏ lọc" cạnh số kết quả) + phân trang SỐ (state qua URL ?q=&date=&sort=&theme=&page=) -> /api/wishes/list; thẻ có #số + giờ gửi + cảm xúc + "Mở trang · chia sẻ" + ⚑ báo cáo (KHÔNG có bình luận — bình luận chỉ ở trang chi tiết /dieu-uoc/[no] và thẻ đọc trên cây); mount AuthBridge
    [no]/page.tsx      # (JSON-LD CreativeWork có `relatedLink` = các ước ở khối Đọc tiếp + BreadcrumbList Trang chủ › Tất cả điều ước › #N) TRANG CHI TIẾT điều ước /dieu-uoc/888 (ISR: generateStaticParams [] + revalidate 300; revalidateWishPage làm mới ngay khi đổi) — chỉ ước approved, không thì 404; generateMetadata = og:title/description/url/type article + twitter summary_large_image (cho Facebook/Zalo/Messenger/X…)
    [no]/WishDetail.tsx # client: tờ ước treo dây đung đưa (+ PHÁO GIẤY `Confetti` khi ước đã thành / chủ vừa đánh dấu Đã đạt); ước người đăng nhập = nền + giấy theo SKIN (lib/wishSkins, chữ thư pháp, Sparkles), ẩn danh = PageSky + giấy trắng + CTA đăng nhập; ước có `storyNo` -> nhãn **Câu chuyện** `.wish-story` ở dòng tác giả (dẫn sang /tam-su/<no>, vé ở /dieu-uoc cũng có). Dưới tờ ước là MỘT tấm `.wd-sheet` (các phần ngăn bằng kẻ mảnh, không card rời): [cảm xúc | `ShareMenu` (Sao chép link · Gửi qua ứng dụng · Facebook · Báo cáo điều ước)] → bình luận (`WishThread`) → `<WishJourney>` (ước có uid) → tuỳ chỉnh của CHỦ NHÂN (xác nhận qua /api/me/wishes?id=; `<details>` gập: giao diện, khung, công khai/riêng tư, tiến độ). Khối ĐỌC TIẾP `ReadMore` (ước liền trước/sau + ≤4 ước cùng chủ đề, `getWishMore` dựng ở server qua prop `more`) ở `<aside class="wd-aside">`: cuối trang trên mobile, cột phải dính khi cuộn ở desktop ≥1040px (`.wd-layout` lưới 2 cột)
    [no]/opengraph-image.tsx, twitter-image.tsx # ảnh chia sẻ RIÊNG mỗi điều ước 1200×630 — vẽ ở lib/wishOg, revalidate 300
    rieng/[key]/page.tsx (+ opengraph-image, twitter-image) # ước RIÊNG TƯ qua link bí mật (shareKey 22 ký tự, KHÔNG đoán được như #số): getWishByKey CHỈ trả khi status==='private' && !flagged (chờ duyệt/bị gỡ/báo cáo -> 404; đã về công khai -> redirect /dieu-uoc/<no>); noindex, robots chặn /dieu-uoc/rieng/, mô tả OG không chứa lời ước; dùng lại WishDetail (prop privateKey)
  tam-su/              # GỐC CÂY TÂM SỰ (diễn đàn, KHÔNG Canvas, PageShell)
    page.tsx           # server ISR 120s: metadata + fallback 15 bài mới (HTML cho Google) + <ForumView/>
    ForumView.tsx      # client: Mọi người / Bài của tôi (nhãn "N mới"), nút Chủ đề `TopicFilter`, Mới viết / Vừa có hồi âm, phân trang qua URL (?topic=&sort=&page=&view=cua-toi)
    shared.tsx         # authed(), GoogleButton, PostTicket (vé bài), ForumReport (⚑), topicOf
    viet/page.tsx, viet/ComposeView.tsx # viết bài (noindex): tiêu đề/chủ đề/thân + nháp localStorage + ẩn danh + WishLinker (gắn ước: không / chọn ước của tôi / viết ước mới)
    [no]/page.tsx      # ISR 120s, metadata OG, JSON-LD DiscussionForumPosting + BreadcrumbList; + `related` ≤4 bài (`relatedPosts`, cùng chủ đề trước) -> khối "Đọc thêm" cuối PostView
    [no]/PostView.tsx  # bài + khối điều ước kèm theo + Ôm một cái + `ShareMenu` (Sao chép link · Gửi qua ứng dụng · Facebook · Gỡ bài (chủ) / Báo cáo); bài + hồi âm (#hoi-am, StickerBar + ẩn danh) là MỘT tấm liền; `PageShell wide` → desktop ≥1040px 2 cột, "Đọc thêm" thành cột phải dính (`.fr-layout`/`.fr-aside`)
  cay-cua-toi/          # CÂY CỦA TÔI — cây ước KÍN cho nhóm (noindex, robots chặn, cần đăng nhập)
    page.tsx, GrovesView.tsx # danh sách: Lời mời đang chờ (Vào cây / Từ chối) + Cây bạn đang ở (thẻ) + Trồng cây mới (tên, lời giới thiệu) + <UserCode>
    [id]/page.tsx      # server: đọc params + ?moi= (mã link mời) -> <GroveView>; metadata KHÔNG chứa tên cây (cây kín)
    [id]/GroveView.tsx # thành viên: số liệu + các mục (Điều ước / Treo điều ước / Thành viên · Mời / Cài đặt cây) nằm trong nút "…" cạnh tiêu đề (MoreMenu); mục Điều ước (cây 3D thu nhỏ <GroveTree3D> nạp lười; dưới là BĂNG TRƯỢT điều ước dạng VÉ như /dieu-uoc (<WishTicket>, scroll-snap, tờ giữa khung = tờ đang xem -> cây xoay tờ đó ra trước + phóng to; bấm tờ trên cây -> trượt tới) và nút "Xem tất cả" chuyển sang danh sách vé; ô treo ước + chủ đề; tim "Thương" + Gỡ) / Thành viên · Mời (chép link mời, Gửi qua…, mời bằng email hoặc mã người dùng; danh sách, chủ "Mời ra", thành viên "Rời cây") / Cài đặt (chủ: đổi tên + giới thiệu, Đổi link mời, Xoá cây). Người ngoài có đúng ?moi= -> thẻ "Bạn được mời vào cây" + Vào cây; còn lại -> "cây kín"
    shared.tsx         # useAuthGate (watchAuth + ready), api() kèm token, LoginCard, copyText, Avatar, dữ liệu mẫu DEMO (bản dev không Firebase; id demo-cty = xem thẻ mời)
    UserCode.tsx       # "Mã của bạn" (8 ký tự XXXX-XXXX, /api/me/code) + Chép mã — cũng hiện ở /tai-khoan
  uoc-thanh/page.tsx   # BẢNG ƯỚC THÀNH (server, ISR 300s + revalidatePath khi chủ đánh dấu Đã đạt / sửa chặng): vé các ước công khai đã "Đã đạt được" (achievedWishes), dấu mộc "Đã thành", số chặng + người đồng hành; CSS .ut-* ở pages.css
  xam-xi/
    page.tsx, FunnyView.tsx # "Góc xàm xí": tab Từng tờ (status 'funny' + lời phê, ?page=) / Bộ sưu tập (?view=bo); KHÔNG hiện tên người viết
  api/
    wishes/route.ts    # POST (JSON, hoặc multipart khi có ẢNH — chỉ người đăng nhập, 1 ảnh: lib/imageServer nén WebP ≤1280px q72 -> Blob wishes/{id}.webp, lưu `image{url,w,h,path}`; ghi doc hỏng thì xoá ảnh): validate+lọc từ+rate-limit -> nếu có Bearer ID token hợp lệ thì approved (đăng ngay — trừ khi `needsReview` thấy từ nhạy cảm như chết/ghét/tai nạn/tự tử thì vào pending, trả `held:true`; đã có ước approved khác -> 409 `one-public`, luật 1 ước công khai/người qua `findPublicWish`), không thì pending; cấp số #N (transaction meta/counters) + keywords; trả {id,no,status}
    wishes/[id]/comments/route.ts # GET bình luận (ai cũng đọc, lọc hidden, `mine` nếu kèm token) / POST bình luận — CHỈ người đăng nhập (verifyIdToken), validateComment + rate-limit theo uid, tăng commentCount (transaction)
    reports/route.ts   # POST báo cáo điều ước/bình luận — CHỈ người đăng nhập, 1 lần/tài khoản/nội dung, đủ AUTO_HIDE_REPORTS (3) -> tự ẩn
    admin/reports/route.ts # GET báo cáo chưa xử lý (gộp theo nội dung) / PATCH hide|dismiss — checkAdmin
    wishes/[id]/journey/route.ts # HÀNH TRÌNH: GET {steps, followCount, following} · POST {action follow|unfollow} (đăng nhập strict, không phải chủ, transaction follows/{uid} + followCount, lần ĐẦU đồng hành báo chủ ước) · PATCH chủ ước {steps: string[]} (sửa danh sách, giữ dấu tích chặng trùng chữ, lọc từ) | {toggle:{i,done}} (tích chặng -> báo người đồng hành) + revalidateWishPage + /uoc-thanh
    groves/route.ts    # CÂY CỦA TÔI: GET {groves (memberUids array-contains), invites (pendingInvites)} · POST {name, desc} tạo cây (≤10 cây/người, lọc từ, 5 cây/giờ)
    groves/[id]/route.ts # GET ?moi= : thành viên -> {grove: GroveDetail}; người ngoài đúng mã -> {preview}; còn lại 404 (không lộ cây có tồn tại) · PATCH chủ {name?, desc?} | {action reset-code|remove uid}, thành viên {action leave} · DELETE chủ (status deleted)
    groves/[id]/join/route.ts # POST {code}: vào cây bằng link mời (joinGrove transaction, ≤200 người) + báo chủ cây
    groves/[id]/invites/route.ts # POST {target}: thành viên mời bằng EMAIL (getUserByEmail để báo chuông nếu có tài khoản; KHÔNG gửi thư) hoặc MÃ NGƯỜI DÙNG -> groveInvites id `<gid>__<uid|e_sha>` (mời lại không trùng)
    groves/invites/[iid]/route.ts # POST {accept}: người được mời (uid hoặc email đã xác minh) nhận -> joinGrove / từ chối
    groves/[id]/wishes/route.ts # thành viên: POST {text, theme} treo ước (validateWish, 12/giờ, báo thành viên khác 1 thông báo gộp/cây) · PATCH {wid, action heart} · DELETE ?wid= (người viết hoặc chủ cây)
    me/code/route.ts   # GET {code}: mã người dùng 8 ký tự (ensureUserCode: userCodes/{code} -> uid, profiles/{uid}.code)
    reactions/route.ts # GET ?ids= (≤30): cảm xúc CỦA MÌNH (getAll wishes/{id}/reactions/{uid}) / POST {wishId, kind}: bật/tắt — chỉ người đăng nhập (verify strict), chỉ ước approved, transaction đổi doc + FieldValue.increment `reactions.<kind>`
    admin/users/route.ts # GET ?q=&filter=all|banned&page= (listUsers ≤3000 -> lọc/sort bộ nhớ, 20/trang, count() điều ước mỗi người) · GET ?uid= (điều ước của 1 người) / PATCH {uid, action: ban|unban|hide-wishes} (ban = Auth disabled + revokeRefreshTokens; không khoá admin) — checkAdmin
    me/profile/route.ts # PATCH {name} (2–40 ký tự, lọc từ) -> Auth displayName + chép tên lên điều ước/bình luận cũ · POST (body ảnh) -> sharp: xoay EXIF, cắt vuông 256px, bỏ metadata, WebP q78 -> Blob avatars/{uid}/{ts}.webp (xoá file cũ bằng deleteStoragePrefix) -> Auth photoURL + ảnh trên bình luận cũ · DELETE -> về ảnh Google. Đường ghi strict, rate-limit theo uid
    me/wishes/route.ts # GET: điều ước CỦA CHÍNH người đăng nhập (where uid==, đơn trường, sort bộ nhớ, ≤500, mọi trạng thái; ?id= chỉ 1 tờ nếu là của mình) / PATCH {id, progress?, skin?, frame?, visibility?} (visibility: approved<->private + tạo shareKey, chỉ khi đang approved/private & không flagged; sang công khai mà đang treo ước khác -> 409, luật 1 ước công khai/người) — chỉ chủ (uid khớp, không thì 404), ghi progress + achievedAt, rate-limit theo uid
    wishes/recent/route.ts # GET: 8 ước approved mới nhất {no,text≤110,theme} cho dải "Vừa treo" trang chủ (latestWishes; CDN 60s + memo 60s)
    stats/route.ts     # GET SiteStats {approved, pending, achieved, posts, pioneersLeft}: số LƯU SẴN ở meta/counters (getSiteStats -> 1 read), CDN 30s + memo 30s; fallback SEED. Trang chủ + /tam-su + /tam-su/viet preload (tải song song với JS)
    wishes/stats/route.ts # GET {approved, pending, achieved} — giữ cho client cũ, đọc chung getSiteStats
    wishes/list/route.ts # GET ?page=&theme=&q=&date=&sort=: approved; q="#888" -> where no==; q chữ -> keywords array-contains + lọc bộ nhớ; còn lại count + orderBy createdAt + offset/limit (sort cũ = lấy đoạn từ cuối rồi đảo, KHỎI index ASC); fallback SEED
    wishes/funny/collections/route.ts # GET: các "bộ xàm xí" (lib/funnyCollections, ẩn bộ rỗng), cache CDN 60s
    admin/funny-collections/route.ts # GET / POST {title, note = LÍ DO CHUNG bắt buộc, wishIds 2–6 tờ ở MỌI trạng thái -> batch: tạo bộ + tờ thành 'funny' + funnyGroup} / PATCH {id, wishIds} (THÊM tờ vào bộ cũ, tổng ≤ 6 tờ còn hiển thị, dọn id tờ đã rời bộ, từ chối tờ đang ở bộ khác) / DELETE {id} (tờ không có lí do riêng nhận lí do chung làm funnyNote rồi rời bộ) — checkAdmin
    wishes/funny/route.ts # GET ?page=: tab Từng tờ = status=='funny' KHÔNG có funnyGroup (tờ trong bộ chỉ hiện ở Bộ sưu tập); đọc tối đa 1000 rồi lọc + phân trang trong bộ nhớ (Firestore không query "thiếu trường") -> {no,text,theme,note,createdAt}, KHÔNG author; cache CDN 60s
    (app/admin/FunnyCollectionsPanel.tsx: tab Xàm xí — gộp các tờ đã tích "Chọn vào bộ" thành bộ + danh sách bộ)
    admin/wishes/route.ts # GET ?status=&page= (list + counts, có tab funny) / PATCH approve|reject|pending|funny (funny bắt buộc `note` ≤300 ký tự -> funnyNote; đổi sang trạng thái khác thì xoá funnyNote; approve ước có uid mà chủ đang treo ước khác -> 409; xử lý ước `held` -> xoá cờ + báo chủ `wish-approved`/`wish-declined`) — quyền qua lib/adminAuth
    forum/route.ts     # GET danh sách bài (livePosts: đọc ≤800 theo createdAt rồi lọc bộ nhớ, memo 15s, CDN 15s) / POST viết bài (strict, wishId tuỳ chọn)
    me/badges/route.ts # GET {stats, pioneer, pioneerNo, pioneersLeft} — trang cá nhân
    forum/count/route.ts # GET {count, pioneersLeft} — giữ cho client cũ, đọc chung getSiteStats (bản mới dùng /api/stats)
    forum/[id]/route.ts # DELETE: chủ bài tự gỡ (status deleted)
    forum/[id]/replies/route.ts # GET hồi âm + hugged/mine / POST hồi âm (chữ và/hoặc sticker, anon) -> replyCount + lastActivityAt + thông báo
    forum/[id]/hug/route.ts # POST bật/tắt ôm (transaction) + thông báo chủ bài
    forum/mine/route.ts # GET bài của mình (where uid==)
    forum/reports/route.ts # POST báo cáo bài/hồi âm -> forumReports, đủ 3 tự ẩn
    admin/forum/route.ts # GET ?view=reported|recent / PATCH {postId, replyId?, action hide|show|dismiss} — checkAdmin
    notifications/route.ts # GET thông báo của mình (where uid==, sort bộ nhớ, ≤60) / PATCH {id?} đánh dấu đã đọc
components/
  HomeClient.tsx       # 'use client'; dynamic import Canvas + lớp UI overlay
  WishTreeCanvas.tsx   # <Canvas> R3F: dpr cap; cảnh cây
  DataBridge.tsx       # render rỗng: subscribe điều ước + poll số điều ước + đặt thời tiết (đêm theo giờ VN, ngày random) -> store
  AuthBridge.tsx       # render rỗng: onAuthStateChanged (Firebase Auth) -> ghi user vào store
  three/
    Tree.tsx           # thân+rễ+cành cổ thụ: ống cong bezier (a->bend->b) thuôn, gộp 1 mesh; vỏ thật qua BarkTexture (fallback vỏ canvas)
    Ground.tsx         # nền (đỉnh núi, texture đất Poly Haven qua GroundTexture; fallback cỏ canvas) + gò + đá SCAN (tảng lớn sườn xa + viên nhỏ rìa đồng cỏ né lối về đền; fallback makeRock)
    SceneWarmup.tsx    # báo store.sceneReady (cho màn chờ mực loang mở) CHỈ khi: mọi ảnh/model cảnh cây đã tải (suspend, cùng cache) + gl.compileAsync xong + đã vẽ 2 khung; trong <Suspense fallback={null}>
    SceneAssets.tsx    # asset Poly Haven CC0 trong public/scene/ (nạp NỀN, Suspense): GroundTexture (leafy_grass, trộn 2 tỉ lệ trong shader chống lộ ô lặp), BarkTexture (bark_brown_02 cho Tree), ScannedRocks (rock_07/rock_09 instanced, chuẩn hoá cỡ 1 m đáy y=0)
    Scenery.tsx        # cảnh quanh đỉnh: THÔNG NHỎ rải xuống sườn (r 24–60, cỡ thật cố định — luật gần xa, ngoài quỹ đạo camera, mọc cụm theo noise, né lối đá về đền + xóm) + xóm 3 nhà + Monastery + <FarLands>
    FarLands.tsx       # CẢNH XA LIỀN MẠCH, DỰNG DẦN sau khi cảnh hiện (4 vành gần→xa, mỗi khung ~6ms, vành xong thì "hiện ra từ sương" uReveal; rồi rừng, rồi làng — KHÔNG chặn màn chờ): lưới địa hình CỰC (r 56→340) theo farHeight, pháp tuyến sai phân trên lưới (+1 hàng đệm -> nối vành không lộ đường) + RỪNG ~7000 cây (mobile 2200, r ≤ ~170, instanced, tán XÙ XÌ ghép 4 cụm lá icosa + 7 chùm nhỏ bát diện lú ra mép, đỉnh bị đẩy ra/vào mạnh, 3 dáng tròn/thon/xoè = 3 InstancedMesh, bóng trong tán nướng vào màu đỉnh, ~144 tam giác/cây, cỡ THẬT như nhau mọi khoảng cách — luật gần xa, đừng phóng to cây xa) + BẢN LÀNG (nhà instanced, cửa sổ sáng về đêm) trên cao nguyên có RUỘNG BẬC THANG. Chung farLight (sáng tối theo uSunDir: mặt hướng nắng ấm, mặt khuất ánh trời lạnh) + farAir (phối cảnh khí quyển + SƯƠNG THUNG LŨNG theo độ cao, mép noise, chỉ từ 70–150m trở ra); fog:false
    Clouds.tsx         # CumulusClouds: atlas canvas 2x2 (nhiều búp nhỏ dẹt ngang, đường bao gồ ghề + sợi mây lơ thơ), mép bị noise "gặm" trong shader (không tròn vo), billboard INSTANCED 1 draw call, R=sáng/A=phủ -> pha uCloudShade→uCloudLit, trôi vòng quanh đỉnh. (Biển mây mặt phẳng ĐÃ BỎ — sương thung lũng vẽ trong shader FarLands)
    SkyDome.tsx        # VÒM TRỜI tự vẽ (thay drei Sky): gradient uTop→uHorizon + quầng/đĩa mặt trời (uSunDir) + trăng & sao lấp lánh khi đêm (Points); gl_Position.z=w -> luôn ở sau cùng
    StonePath.tsx      # VÒNG phiến đá trắng (ÍT, tách xa, lộ cỏ) quanh gốc cây + LỐI ĐÁ BƯỚC (từng phiến tách rời, hở cỏ ~0,6–0,8m, so le trái/phải, seed cố định) chạy về hướng đền (peakCenter, xuống thung lũng, mờ dần); đá RoundedBox bo góc + texture canvas nứt/sứt/lốm đốm; bám groundHeight + nghiêng slopeQuaternion nhẹ, instanced
    Meadow.tsx         # cỏ PHỦ KÍN ĐỒI 2 lớp: gần (đỉnh phẳng, khóm 4 lá, 9000/mobile 3200) + xa (sườn trên tới rEdge+17, khóm 3 lá to, 5200/1800); né gốc/vòng đá/dải đá về đền/bàn thư pháp. Khóm = lá thon cong (makeTuft, gốc tối->ngọn sáng vertex color, pháp tuyến hướng lên) instanced, gió GPU + cỏ lau viền rìa (thân mảnh 0,56m + bông thon 0,12×0,3, cao tổng ≈0,55–0,85m — đừng phóng to lại, trông như cục bông che cảnh) + hoa vàng (points)
    Foliage.tsx        # tán lá (shader: lá RUNG từng card theo gió, AO giả tối dần vào lõi/mặt dưới tán, XUYÊN NẮNG khi nhìn ngược mặt trời theo skyUniforms.uSunDir, tắt về đêm): card "cành lá" (ảnh lá thật Poly Haven island_tree_02 ghép thành chùm trên cành, atlas 2 biến thể public/scene/leaves.webp, chọn qua attribute aVar; fallback card canvas) MỌC TỎA từ đầu cành (gốc card ở trong), PHÁP TUYẾN HÌNH CẦU từ tâm tán (không lật mặt sau) -> tán sáng mềm như một khối; + HỆ CÀNH khô phân nhánh (lib/branch, gộp 1 mesh); 70 card/đầu cành (mobile 40), đung đưa theo gió
    Blossoms.tsx       # hoa trên tán = point sprite mềm (texture canvas), bob theo gió
    DecorPapers.tsx    # giấy đỏ trang trí (InstancedMesh, seed cố định) — lắc GPU qua lib/paperMaterial; KHÔNG click. CŨNG cập nhật `paperUniforms` (uTime/uWind) cho MỌI tờ giấy mỗi khung
    WishPapers.tsx     # tờ ước đã duyệt (InstancedMesh) — CHỈ NGẮM, KHÔNG click; số tờ = stats.approved (chặn 200/500), vị trí tất định seed `p<i>`; `stats.achieved` tờ tô VÀNG (#e8b53a, rải đều theo thứ tự tờ — không gắn với ước cụ thể); dây nối cành; ma trận TĨNH, lắc ở vertex shader (lib/paperMaterial)
  GroveTree3D.tsx      # CÂY CỦA TÔI: Canvas RIÊNG khung ~340px, cây ước trên ĐẢO NỔI (KHÁC cây trang chủ); bồng bềnh, tán đung đưa, đá bay chao; tờ ước instanced màu chủ đề (hangFor theo id ước), tờ đang xem to + sáng; tự quay chậm, kéo ngang xoay (touch-action pan-y), xoay tờ được chọn ra trước; frameloop 'never' khi khuất/tab ẩn; tự cập nhật paperUniforms (không có DecorPapers)
  groveGeo.ts          # dựng hình low-poly thuần three cho GroveTree3D, tất định theo id nhóm: cây (thân thuôn, bạnh rễ, cành 2 tầng, tán icosahedron méo tô sáng/tối theo hướng nắng, 6 tông lá), đảo (viền lượn, cỏ/đất/đáy đá sọc tầng nhọn dần), rễ + dây leo thòng, đá, mảnh đá bay, cỏ + hoa instanced (ít hơn trên mobile). Màu theo TỪNG MẶT (vertex color + flatShading), không texture
    CalligraphyDesk.tsx# bàn thư pháp 3D; onClick -> mở composer; có hào quang
    TreeLantern.tsx    # ĐÈN ĐÁ đứng kiểu sân chùa (bệ, trụ, hộp đèn giấy dó, mái cong; ~1,6m) cạnh gốc cây = nguồn sáng THỨ 2 (pointLight ấm, KHÔNG đổ bóng, distance 10): mạnh về đêm (9), mưa/mây vừa, nắng chỉ hắt nhẹ; lập loè nhẹ
    Monastery.tsx      # ĐỀN 3 tầng cầu kỳ trên đỉnh núi xa (peakCenter, quay về tâm): bệ đá+bậc, cột son, mái đầu đao, cửa/đèn lồng PHÁT SÁNG + hạt sáng nhẹ — CHỈ TRANG TRÍ (đã bỏ onClick + vùng chạm vào phòng Rừng Trúc)
    Petals.tsx         # cánh hoa rơi (Points), ẩn khi mưa
    Rain.tsx           # mưa (LineSegments), hiện khi điều kiện = rain
    Dew.tsx            # giọt sương lấp lánh trôi (Points, JS)
    Critters.tsx       # bướm + chuồn chuồn (texture cánh canvas), vỗ cánh, bay vòng
    CameraRig.tsx      # orbit + pinch tự viết; nhìn NGANG tầm cây (phi 1.36–1.56, mặc định 1.47 — KHÔNG nhìn từ trên xuống), bán kính 14 (mobile 17), zoom 8–19; tự xoay khi idle; cập nhật pointer.moved
    SceneEnv.tsx       # ánh sáng + fog theo điều kiện + <SkyDome>; mỗi frame: stepSky (bảng màu trời chuyển mượt), fog.color = uHorizon, "tick" gió
    useIsMobile.ts     # hook phát hiện mobile — đọc ĐỒNG BỘ ngay render đầu (chỉ dùng trong Canvas ssr:false) để điện thoại không dựng cảnh cỡ desktop rồi dựng lại
  ui/
    SkyBackdrop.tsx    # div #sky gradient theo điều kiện thời tiết
    AccountButton.tsx  # nút HÌNH NGƯỜI cạnh huy hiệu giờ (trong WeatherPanel): menu nhỏ — chưa đăng nhập: Tiếp tục với Google + Điều ước của tôi; đã đăng nhập: ảnh/tên + Điều ước của tôi (/tai-khoan) + Cây của tôi (/cay-cua-toi) + Đăng xuất; chưa đăng nhập cũng có 2 link này; user từ store (AuthBridge)
    WeatherPanel.tsx   # huy hiệu góc trên-phải (+ AccountButton): icon thời tiết + GIỜ VIỆT NAM (ghi qua ref) — KHÔNG còn nút chuyển; mobile chỉ icon + giờ
    ReactionIcon.tsx   # icon cảm xúc NHIỀU MÀU vẽ tay (tim đỏ, cỏ bốn lá xanh, sao vàng; gradient + điểm sáng, useId cho id gradient) — luôn hiện màu, KHÔNG phải emoji
    Reactions.tsx      # hàng nút cảm xúc (ReactionIcon; đã thả -> nền/viền/số theo màu cảm xúc, icon nảy nhẹ) + hook useMyReactions(ids) (1 request/trang); chưa đăng nhập bấm -> mở Google rồi thả; dùng ở vé /dieu-uoc, trang chi tiết
    WishFrame.tsx      # lớp KHUNG trang trí tờ ước (lib/wishFrames): SVG/CSS nhỏ (mặt trời Đông Sơn, mây cuộn, lá tre, mũi thêu, đoá sen) — con ĐẦU của .wd-paper/.card, z-index -1 (dưới chữ), màu --wfr-c theo điểm nhấn skin/màu chủ đề; class tiền tố `wfr` (KHÔNG `wf` — trùng bộ lọc /dieu-uoc)
    WishPhoto.tsx      # ảnh đính kèm điều ước: variant card (thẻ đọc ở cây, khung tỉ lệ kẹp 4:3→2:1) / thumb (vé danh sách, /tai-khoan, admin: vuông, cắt) / detail (trang chi tiết, kẹp 4:5→2:1, ≤70dvh); ảnh chính CONTAIN (không cắt), lệch tỉ lệ thì lớp .wp-fill = chính ảnh đó cover + blur lấp dải trống; aspect-ratio inline (không nhảy layout), thumb lazy / còn lại eager, bấm -> lightbox (portal, Esc/chạm nền đóng); ảnh lỗi tự ẩn
    Sparkles.tsx       # làm thẻ/vé ước của người đăng nhập NỔI BẬT: viền vàng conic xoay (mask chừa mép 2px), hào quang thở (prop `glow`, tắt cho vé vì mask cắt mép), sao 4 cánh nhấp nháy, vệt sáng quét; nền giấy ánh kim + dấu "Ước" mạ vàng ở globals.css. Chỉ animate transform/opacity, tắt khi reduced-motion; tên người gửi `.spk-name` viết thư pháp, KHÔNG kèm ảnh
    WishJourney.tsx    # HÀNH TRÌNH ở trang chi tiết (chỉ ước có uid): sợi chỉ đỏ nối các nút thắt = chặng (màu --wd-accent của skin), thanh tiến độ; CHỦ: tích chặng, "Sửa chặng" (ô nhập ≤7, Thêm/bỏ), đủ chặng thì gợi ý "Đánh dấu Đã đạt được"; NGƯỜI KHÁC: nút Đồng hành (chưa đăng nhập -> popup Google trong cú bấm rồi đồng hành luôn) + số người đồng hành; CSS .wj-* ở pages.css
    WishThread.tsx     # bình luận 1 điều ước (đọc: ai cũng được; viết: đăng nhập Google) + export ReportButton (chọn lý do -> /api/reports). Nhiều bình luận vẫn gọn: dạng bong bóng + cột ảnh đại diện (ảnh / chữ cái đầu / triện người giữ cây), chỉ hiện 5 cái MỚI NHẤT + nút "Xem N bình luận trước" (mở thêm 10/lần, client-side trên tối đa 200 cái API trả), giờ tương đối ("5 phút", đủ ngày giờ ở title), chữ >280 ký tự/>5 dòng thu gọn 5 dòng + "Xem thêm", cờ báo cáo dạng icon mờ (`ReportButton compact`) cuối dòng tên
    LegalPage.tsx      # khung trang pháp lý (PageShell + .pg-prose) + CONTACT_EMAIL/UPDATED_AT
    MoreMenu.tsx       # nút "…" cạnh tiêu đề PageShell (prop `menu`): bảng nhỏ = dòng số liệu phụ (`info`) + mục chuyển chế độ xem (`items`, menuitemradio). Dùng ở /cay-cua-toi/[id] (số liệu + các mục của cây, cả Treo điều ước), /tam-su (Bài của mọi người / của tôi), /xam-xi (Từng tờ / Bộ sưu tập), /tai-khoan + /uoc-thanh (số liệu). Quy ước: số liệu phụ + chuyển chế độ xem đưa vào "…"; bộ lọc dùng thường xuyên (chủ đề, sắp xếp, tìm) giữ ngoài
    PageShell.tsx      # khung chung trang KHÔNG Canvas: PageSky (4 lớp trời + sao + CẢNH NHIỀU LỚP SVG .pg-land far/mid/near = núi xa có chùa / đồi + sương / rặng thông, màu theo mốc giờ --ls-*, parallax theo chuột --px/--py VÀ theo cuộn --sy (lớp gần trồi nhanh hơn, trăng/mặt trời .pg-orb lặn xuống) + đèn trời .ld-lantern nằm giữa đồi và rặng thông) + hero THẤP (nút tròn về cây CÙNG DÒNG tiêu đề thư pháp/plainTitle, cuối dòng là chuông + prop `menu` = nút "…" <MoreMenu>; dưới là lead, stats, giờ HN — prop `clock={false}` để tắt) + tờ nội dung (giãn hết chiều cao; TRONG SUỐT HOÀN TOÀN, không mép, không lớp phủ -> header + thân chung nền trời đèn lồng rõ nét; chữ nằm thẳng trên trời (.pg-tools/.pg-count/.pg-status/.sk-blurb) dùng màu --pg-hero-* + bóng mảnh, chip có nền giấy hơi trong, khối chữ dài (.pg-prose, .adm-user, .acc-login) đặt trên "tờ giấy" 90%); `skyTheme` (= PageSky `theme`) đổi màu + dáng đèn theo chủ đề (tim cho Tình yêu, sao cho Ước mơ, tròn cho Gia đình/Tình bạn/Tâm sự; CSS `.pg-sky[data-theme]`), dùng ở /dieu-uoc (chủ đề đang lọc) và /dieu-uoc/[no] (chủ đề của ước); data-sky cập nhật mỗi phút qua ref; CHẠM ĐÈN TRỜI (useLanternTouch: đèn sáng bừng + vút lên, chuột thì trời parallax --px/--py)
    SeDuyenCard.tsx    # thẻ CTA ở tab Tình yêu /dieu-uoc: 2 tờ ước nối chỉ đỏ thắt tim (SVG + CSS .sd-*), link ra trang Se duyên = web Mai Mối (mai-moi.online, tab mới)
    Icon.tsx           # icon nét SVG inline (currentColor) — THAY emoji làm icon ở mọi nơi
    ThemeMark.tsx      # dấu CHỦ ĐỀ trên thẻ ước: icon trong vòng tròn màu chủ đề (tên ở title/aria-label) — thay nhãn chữ "Tình yêu", "Tâm sự"… ở /dieu-uoc, trang ước (`solid`), /uoc-thanh, /xam-xi, /tai-khoan; `TopicMark` cùng kiểu cho chủ đề bài Trải lòng (vé bài, Đọc thêm, trang bài); cũng ở admin, Cây của tôi, khối Đọc tiếp, thẻ ước trong bài; `THEME_OPTS`/`TOPIC_OPTS` cho bộ lọc
    TopicFilter.tsx    # bộ lọc chủ đề GỌN: 1 nút (phễu / dấu chủ đề đang chọn) bấm mới mở bảng chọn (dùng style `.pg-more-pop`) — thay hàng chip chủ đề ở /dieu-uoc (trong hàng lọc `.wf-row`) và /tam-su (trong `.pg-tools`)
    Composer.tsx       # bảng viết (+ link "Kể câu chuyện trước rồi hãy ước" sang /tam-su/viet mang theo lời ước + chủ đề): chọn theme + nhập text -> POST /api/wishes; chưa đăng nhập: CTA ít chữ (1 dòng + 3 nhãn icon + nút "Tiếp tục với Google" có vệt sáng quét CSS) và nút gửi đổi thành "Gửi ẩn danh"
    NavDock.tsx        # MENU dock góc dưới-phải (nút cuộn giấy có icon 3 gạch + chữ MENU): Viết (store) · Trải lòng (+ số bài) · Tất cả ước · Bảng Ước Thành · Góc xàm xí (route); KHÔNG có "Về cây" (đã ở cây) và mục "của tôi" (ở AccountButton); ẩn khi roomOpen/composerOpen
    NotificationBell.tsx # `useNotifications()` (tải khi mở trang/quay lại tab + REALTIME qua notifyPing) + `NotificationPanel` (danh sách) + CHUÔNG mặc định (chỉ PageShell); trang chủ dùng hook + panel trong AccountButton
    Badge.tsx          # viên huy hiệu cạnh tên (huân chương mini + tên, màu theo loại; `big` cho trang cá nhân)
    BadgeArt.tsx       # HÌNH huy hiệu: huân chương SVG vẽ tay (ruy băng + đĩa gradient + vành vàng + biểu tượng riêng mỗi loại); `locked` = xám mờ (KHÔNG icon khoá)
    RichText.tsx       # hiển thị bài Trải lòng có định dạng: Markdown tối giản (**đậm**, *nghiêng*, ==tô sáng==, "> " trích dẫn, "- " danh sách) -> phần tử React, KHÔNG dangerouslySetInnerHTML
    PhotoSlider.tsx    # SLIDE ảnh bài Trải lòng (scroll-snap ngang, chấm + mũi tên + số 1/3, bấm -> lightbox ←/→/vuốt); KHÔNG xếp ảnh dọc
    ShareMenu.tsx      # MỘT nút "Chia sẻ" -> menu: Sao chép link · Gửi qua ứng dụng (Web Share) · Facebook; `children` = mục phụ cuối menu (vd ReportButton). CSS `.shm*` ở pages.css
    Spinner.tsx        # vòng xoay "đang lưu" trong nút gửi (đi kèm khoá ref chống bấm 2 lần + aria-busy)
    Skeleton.tsx       # khung xương khi chờ API (TicketSkeleton / CommentSkeleton / CardGridSkeleton / BlockSkeleton / SkLine), CSS `.sk*` ở pages.css
    FormatBar.tsx      # thanh định dạng trên textarea viết bài (bọc ký hiệu quanh vùng chọn, Ctrl/⌘+B/I) + nút Xem trước ở ComposeView
    Sticker.tsx        # Sticker (1 nhãn dán) + StickerBar (Nhãn dán / Biểu cảm) cho ô bình luận
    LacBird.tsx        # <img> chim Lạc (public/chim-lac.webp) + mix-blend-mode
    Toast.tsx
    RecentTicker.tsx   # dải "Vừa treo" đáy trang chủ (thay dòng gợi ý khi có dữ liệu): tải /api/wishes/recent SAU sceneReady +1,8s, xoay vòng 6,5s (dừng khi tab ẩn / mở composer/menu), bấm -> /dieu-uoc/<no>; CSS .ticker/.tkr-* ở globals.css
    WishStats.tsx      # huy hiệu dưới tiêu đề: "N điều ước trên cây" + "M đang chờ duyệt" (luôn hiện, kể cả 0; icon SVG) từ store.stats, bấm -> /dieu-uoc
    Loader.tsx         # màn chờ: chữ 'Cây Ước Nguyện' trên giấy dó (canvas 2D) + ĐÈN TRỜI bay lên (CSS thuần, mảng LANTERNS; mobile 5 chiếc; tan dần khi mở) → shader WebGL thuần MÀU NƯỚC LOANG mở ra cây 3D khi useScene.sceneReady (≥1.5s, tối đa 9s); không WebGL/reduce-motion → mờ dần; chỉ hiện 1 lần mỗi phiên (loaded)
lib/
  auth.ts              # client: watchAuth/signInGoogle/signInFacebook/signOutUser/getIdToken (chờ authStateReady) + type AuthUser (Firebase Auth nạp lười qua loadAuth)
  themes.ts            # THEMES (8 chủ đề) + ThemeKey + isThemeKey
  skills.ts            # SKILL_CATEGORIES (4 nhóm: Nấu/Trồng/Chụp ảnh/Chăm sóc da) cho /ky-nang — mỗi kỹ năng có img (Wikimedia Commons, đã verify 200) + source (Wikipedia, ad-free). Thuần dữ liệu
  peaks.ts             # RINGS[0] + peakCenter(0,2) = vị trí/cao độ thiền viện (farHeight dựng ngọn núi đỉnh phẳng đúng chỗ này; StonePath/Meadow/Ground né lối) + CLOUD_SEA_Y (-26) + VALLEY_FLOOR
  farTerrain.ts        # farHeight(x,z): sườn đỉnh (terrainHeight(x,-z)) + khối núi ridged-noise (|q| mềm -> sống tròn) + tháp đá vôi (jittered grid, chân elip xoay, vai tròn) gộp smax -> dãy LIỀN; ngọn thiền viện đỉnh phẳng; hành lang nhìn về đền không có tháp; HAMLETS (cao nguyên bản làng) + terraceMask; farSlope; vnoise/fbm dùng chung
  tree.ts              # BRANCHES/TIPS (hình học cây), THEME_ZONE, PRNG tất định, anchorFor/tipFor
  terrain.ts           # terrainHeight(x,z) (sống núi tần số thấp, mask sin² -> sườn mượt không gấp khúc) + GROUND_SIZE 150/SEG 150 (ô 1m) + groundMeshHeight (ngoài GROUND_FADE_R=63 chìm xuống dưới lưới FarLands) + groundHeight(x,z)=terrainHeight(x,-z) cho ĐẶT vật (z bị lật do rotateX) + rEdgeAt + VALLEY + HỆ BÁM ĐẤT: terrainNormal(x,z) + slopeQuaternion(x,z,blend) (nghiêng vật theo sườn)
  branch.ts            # makeBranch() HỆ cành khô phân nhánh cong gnarled (đệ quy, ống CatmullRom thuôn) + mergeBranches() -> 1 geometry
  rock.ts              # makeRock(seed) tảng đá LIỀN KHỐI kín (icosphere + nhiễu liên tục + kéo lệch trục -> watertight, không hở)
  textures.ts          # texture PBR sinh thủ tục (canvas): vỏ cây, chùm lá sồi, cỏ + normal map
  weather.ts           # Condition, SKIES, WX_VI, PRESETS (đèn/fog), randomDayWeather (nắng 55%/mây 27%/mưa 18%), randomWind
  skyPalette.ts        # bảng màu trời/núi xa/mây theo Condition (PALETTES) + `skyUniforms` DÙNG CHUNG cho SkyDome/núi/mây; stepSky (lerp mỗi frame), snapSky, SHADER_OUTRO (tonemapping+colorspace)
  skyPhase.ts          # mốc trời theo GIỜ VN (UTC+7): skyPhase dawn/day/dusk/night, vnClock, phaseFromUrl (?sky=), SKY_INIT_SCRIPT (inline ở layout, đặt <html data-sky> trước khi vẽ)
  paperMaterial.ts     # tờ giấy treo cây (WishPapers + DecorPapers): paperTexture (canvas 64×96 vẽ 1 lần: vân giấy dó, viền nhũ vàng, nét mực; RGB=hoạ tiết, A=độ phủ lên màu instance), paperGeometry (cong nhẹ), swingAttribute (aSwing pha/nhịp/biên độ), withPaperSwing (onBeforeCompile: xoay quanh điểm treo theo uTime/uWind) + paperUniforms dùng chung
  windMaterial.ts      # makeWindMaterial(): MeshLambertMaterial + vertex shader gió GPU (.tick)
  profanity.ts         # containsProfanity + validateWish (≥30 ký tự, ≥6 chữ, + `needsReview`: từ nhạy cảm -> ước người đăng nhập vào hàng chờ thay vì tự đăng; chặn gõ bừa/lặp từ) + validateComment (≤300) (giữ dấu, khớp theo TỪ; ưu tiên KHÔNG chặn nhầm)
  ratelimit.ts         # rate-limit theo IP (in-memory)
  wishLimit.ts         # server: chống spam ước THEO NGƯỜI (uid / IP băm) ở Firestore `wishLimits/{key}`, kiểm trong transaction cấp số: cách ≥60s, ≤4/giờ, ≤12/ngày, ước ngắn (<25 ký tự) ≤3/ngày, không trùng 8 ước gần nhất (bỏ dấu)
  runtime.ts           # windRef {current,target} + pointer {moved,dragging} + player (vị trí/hướng/ngồi/đích/phím/người khác) + walkTo() — chia sẻ KHÔNG re-render
  forum.ts             # client+server: FORUM_NAME/PATH, TOPICS, giới hạn, validatePost/Reply, type ForumPost/Reply/LinkedWish, loadSeen/markSeen, DRAFT_KEY
  forumServer.ts       # server-only: relatedPosts(no, topic) (Đọc thêm: cùng chủ đề trước, dùng memo livePosts) + publicPost/publicReply (KHÔNG uid; ẩn danh không tên/ảnh), livePosts (memo 15s), getPostByNo (+ đọc lại ước kèm theo), revalidatePost
  badges.ts            # client+server: BADGES (6 huy hiệu + nhiệm vụ), PIONEER_LIMIT, BADGE_ORDER, readStats, questProgress, bestBadge
  badgeServer.ts       # server-only: badgeRef, readBadge (huy hiệu hiện cạnh tên), bumpStat (+1 bộ đếm, không ném lỗi)
  notify.ts            # server-only: notify(db, items) ghi `notifications` (batch, id cố định để gộp), không ném lỗi
  stickers.ts          # STICKERS (8 nhãn dán) + isStickerKey + QUICK_EMOJI
  funnyCollections.ts  # "bộ xàm xí": hằng số giới hạn + loadCollections (getAll điều ước, lọc status funny, không author)
  wishes.ts            # type Wish (+no, commentCount), SEED_WISHES, MAX_RENDER_MOBILE/DESKTOP (trần số tờ trên cây)
  notifyPing.ts        # client: watchNotifyPing(uid) — onSnapshot doc notifyPing/{uid} (Firestore nạp lười) -> chuông tải lại
  agentContent.ts      # server-only: (Markdown trang ước có mục "Đọc tiếp" từ getWishMore, bài Trải lòng có "Đọc thêm" từ relatedPosts — giống HTML) MỘT nguồn nội dung cho AI agent — llmsTxt/llmsFullTxt/pageMarkdown/notFoundMarkdown/latestWishes (cũng dùng cho HTML dựng sẵn ở /dieu-uoc + sitemap). ĐỔI TÍNH NĂNG -> SỬA FILE NÀY
  reactions.ts         # REACTIONS (heart/clover/star + nhãn + màu), readCounts — client+server
  wishFrames.ts        # 6 KHUNG tờ ước (Trơn/Đông Sơn/Mây lành/Tre xanh/Chỉ thêu/Hoa sen) — chủ nhân chọn ở trang chi tiết (cạnh Giao diện), chỉ ước có uid; client+server
  wishSkins.ts         # 5 giao diện trang chi tiết (Giấy đỏ/Trăng đêm/Hoa đào/Ngọc bích/Hoàng kim) + PLAIN_SKIN cho ước ẩn danh — dùng chung cho CSS (--wd-*) và ảnh OG
  imageServer.ts       # server-only: toWebp(buf,{max,square,quality}) (sharp: xoay EXIF, bỏ metadata, WebP) + uploadWebp(path) -> URL công khai + deleteStorageFile/deleteStoragePrefix + isImageStorageConfigured. Nơi lưu: Vercel Blob khi có BLOB_READ_WRITE_TOKEN, không thì Firebase Storage (cần Blaze) — dùng cho ảnh đại diện + ảnh điều ước + ảnh bài Trải lòng
  wishOg.tsx           # server-only: renderWishOg(w) vẽ ảnh chia sẻ 1200×630 (dùng chung trang công khai + riêng tư)
  imageResize.ts       # client: shrinkImage(file, {max, square}) thu nhỏ (+ cắt vuông cho ảnh đại diện) ra WebP (Safari cũ: JPEG) trước khi tải lên
  grove.ts             # client+server: CÂY CỦA TÔI — mô hình Firestore (comment đầu file), GROVE_PATH/grovePath/groveInviteUrl, GROVE_LIMITS, type GroveSummary/Detail/Preview/Member/Wish/Invite, validateGroveName, mã người dùng (CODE_ALPHABET, normalize/isUserCode/formatUserCode), isEmail
  groveServer.ts       # server-only: groveRef, newInviteCode, isMember (memberUids + status live), summary/preview/detail (members ≤200 + wishes ≤120 + getAll tim của mình), joinGrove (transaction), pendingInvites (toUid + toEmail đã xác minh), inviteIsFor, ensureUserCode, uidFromCode
  journey.ts           # client+server: HÀNH TRÌNH — type JourneyStep {t, done, at}, MAX_STEPS 7, readSteps, validateStepTexts, stepsDone, STEP_IDEAS
  journeyServer.ts     # server-only: notifyFollowers (báo người đồng hành theo lô 50, id thông báo cố định), wishHref, achievedWishes (Bảng Ước Thành: where progress== đơn trường rồi lọc approved + sort bộ nhớ, React cache)
  wishDetail.ts        # server-only: getWishMore(w) (khối Đọc tiếp: liền trước/sau theo createdAt — 'sau' dùng limitToLast trên thứ tự giảm dần — SDK đảo thành TĂNG dần nên CẦN index (status ASC, createdAt ASC) — + ước cùng chủ đề gửi gần đó; mỗi truy vấn tự bắt lỗi riêng) + getWishByKey(shareKey) + revalidatePrivatePage, parseWishNo, getWishByNo (React cache, approved, fallback SEED), revalidateWishPage(no) (gọi ở admin/wishes, reports, admin/reports, funny-collections, me/wishes)
  wishMeta.ts          # client+server: formatNo, formatWishTime (giờ VN), splitWishTime (cuống vé), WishProgress/PROGRESS_LABEL/isProgress, foldVi/searchTokens (bỏ dấu -> keywords), parseNoQuery, REPORT_REASONS, AUTO_HIDE_REPORTS
  siteStats.ts         # SiteStats (type) + loadSiteStats() (client: mọi component chung 1 request /api/stats, gộp 30s) + preloadSiteStats() (Server Component: react-dom preload as=fetch)
  siteStatsServer.ts   # server-only: wishDelta/postDelta -> writeStats (trong transaction/batch) / statFields (gộp vào set counterRef có sẵn); readSiteStats (1 read, statsAt quá 24h hoặc thiếu số -> recountSiteStats bằng count() rồi ghi đè); getSiteStats (memo 30s)
  wishServer.ts        # server-only: ensureNumbering (lần đầu đánh số TẤT CẢ ước cũ theo createdAt + keywords, rồi đặt meta/counters), counterRef, viewerFromRequest (verifyIdToken), publicWish
  firebase.client.ts   # init client SDK: loadAuth() (đăng nhập) + loadDb() (CHỈ cho chuông realtime) — NẠP LƯỜI bằng dynamic import (Promise, cache 1 lần); null nếu thiếu env
  firebase.admin.ts    # init Admin SDK (server-only): getAdminDb + getAdminAuth (verifyIdToken) + getAdminBucket (Storage, ảnh đại diện)
  adminAuth.ts         # server-only: checkAdmin(req) — Bearer ID token + email_verified ∈ ADMIN_EMAILS, hoặc x-admin-secret
store/
  useScene.ts          # zustand: cond (thời tiết), stats (approved/pending — cũng là SỐ TỜ treo trên cây), bumpStats, composerOpen, toast, loaded, navOpen, user
scripts/seed.mjs       # seed vài điều ước 'approved' vào Firestore
scripts/seed-sample.mjs # `npm run seed:mau`: đưa ước MẪU "Xuân Phong" (ảnh public/samples/xuan-phong-lam-viec.webp: ảnh chụp "Laptop and coffee on a desk" (Wikimedia Commons, CC0 — không cần ghi nguồn, không có người), skin Trăng đêm, khung Mây lành) lên Firestore + Storage thật; doc id cố định (chạy lại không trùng); yêu cầu meta/counters đã có
public/samples/        # ảnh minh hoạ cho dữ liệu mẫu (WebP đã nén như server)
firestore.rules        # client read 'approved' (wishes) + notifyPing/{uid} (chỉ chủ uid); write = false (ghi qua Admin SDK)
storage.rules          # Firebase Storage: client read/write = false (upload chỉ qua API/Admin SDK; ảnh xem bằng URL token)
firebase.json          # trỏ firestore.rules + firestore.indexes.json + storage.rules cho `firebase deploy`
firestore.indexes.json # composite index: (status,createdAt DESC) + (status,theme,createdAt DESC) cho /api/wishes/list + (status,createdAt ASC) cho getWishMore. Sửa file -> CHẠY NGAY `npm run deploy:indexes` (Vercel KHÔNG deploy index)
.github/workflows/ci.yml # CI: lint + build mỗi push/PR vào master
```

## 4. Luồng dữ liệu

### Điều hướng (menu dock)
`NavDock` (góc dưới-phải): nút mở vẫn dáng **cuộn giấy** (CSS thuần) nhưng nội dung là **icon 3 gạch + chữ "MENU"** (trước là chữ thư pháp "Bí" — người dùng không nhận ra là menu). Các mục:
- **Cây ước nguyện** → đóng composer/wish (đổi state).
- **Viết điều ước** → `composerOpen=true` (giống bấm bàn thư pháp).
- **Trải lòng** (số bài cạnh tên = `useScene.stats.posts`, có sẵn từ `/api/stats` của DataBridge, không request riêng) → `router.push('/tam-su')` (diễn đàn Gốc Cây Tâm Sự, xem mục riêng).
- **Tất cả ước nguyện** (`/dieu-uoc`) · **Điều ước của tôi** (`/tai-khoan`) · **Góc xàm xí** (`/xam-xi`) — route thật, KHÔNG Canvas.
- **ĐÃ BỎ (11–12/2026):** Phòng ôn bài Rừng Trúc (gỡ hẳn code: FocusRoom, presence `/api/presence` + `sessions`, bàn thờ, `public/room/`) + Kỹ năng sống khỏi menu (route `/ky-nang` vẫn giữ, vẫn trong sitemap cho SEO).

### Gốc Cây Tâm Sự (diễn đàn `/tam-su`)
- **Đọc** (ai cũng được): `/tam-su` (server dựng sẵn 15 bài mới nhất làm fallback cho Google; client `ForumView` gọi `GET /api/forum?topic=&sort=new|hot&page=`) · `/tam-su/<no>` ISR 120s + JSON-LD `DiscussionForumPosting` + bản Markdown cho agent.
- **Viết** (`/tam-su/viet`, chỉ người đăng nhập, `verifyIdToken` strict): tiêu đề 6–120, thân 30–15000 ký tự, 7 chủ đề (`lib/forum` TOPICS), tuỳ chọn **ẩn danh** (vẫn lưu uid, chỉ không trả tên/ảnh), **nháp tự lưu localStorage** (`DRAFT_KEY`). Đăng ngay (không hàng chờ) — lọc từ + rate-limit 3 bài/30 phút; số `#N` từ `meta/counters.postNo`.
- **Kể chuyện trước rồi ước**: khung viết điều ước (`Composer`) có link `.cmp-story` → `/tam-su/viet?uoc=1&cd=<chủ đề>&loi=<lời ước>`; ComposeView GHI các tham số này vào nháp localStorage (bật "Viết ước mới") TRƯỚC khi nạp nháp rồi xoá query — đừng setState trực tiếp từ query (StrictMode chạy effect 2 lần, lần 2 mất query sẽ bị nháp cũ đè).
- **Gắn điều ước (tuỳ chọn)**: chọn từ ước CÔNG KHAI của mình (`/api/me/wishes`) hoặc viết ước mới (client POST `/api/wishes` trước, rồi gửi `wishId` kèm bài; đăng bài lỗi thì lần sau dùng lại tờ ước vừa treo). Server chỉ nhận ước có `uid` = người viết và `status==approved`; lưu `wishId` + `wishNo`. Trang bài đọc lại ước lúc dựng — ước không còn công khai thì ẩn khối "Và rồi, mình ước". Bài ẩn danh + gắn ước → cảnh báo có thể lộ danh tính.
- **Hồi âm** `replies` (+ nhãn dán, ẩn danh tuỳ chọn, nhãn "Chủ bài" khi người viết bài trả lời) · **Ôm một cái** `hugs/{uid}` + `hugCount` · **Báo cáo** `/api/forum/reports` (đủ 3 → bài `hidden`/hồi âm ẩn) · chủ bài tự **Gỡ** (`DELETE /api/forum/[id]` → `status:deleted`) · admin tab **Tâm sự** (`/api/admin/forum`: bị báo cáo / bài mới, Ẩn / Hiện lại / Bỏ qua).
- **"Bài của tôi"** (`/tam-su?view=cua-toi`, `/api/forum/mine`): so `replyCount` với số đã xem (`markSeen`, localStorage) → nhãn "N mới" trên vé.

### Hành trình điều ước (`lib/journey`, `lib/journeyServer`, `WishJourney`)
- **Chặng**: chủ ước (ước có `uid`, đang approved/private, không flagged) chia điều ước thành ≤7 chặng ở trang chi tiết → `PATCH /api/wishes/[id]/journey {steps}`; tích từng chặng `{toggle:{i,done}}` → server ghi `steps[i].done/at` rồi **báo mọi người đồng hành** (`wish-step`, id `step__<wish>__<i>__<uid>` → bỏ tích rồi tích lại không spam).
- **Đồng hành**: người đăng nhập (không phải chủ) bấm Đồng hành → `wishes/{id}/follows/{uid}` `{on}` + `followCount`; bỏ = `on:false` (KHÔNG xoá) nên chỉ lần đầu mới báo chủ (`wish-follow`).
- **Đã đạt được** (`PATCH /api/me/wishes {progress:'achieved'}` từ `/tai-khoan` hoặc trang chi tiết) → báo người đồng hành `wish-achieved` (chỉ khi trước đó chưa achieved) + `revalidatePath('/uoc-thanh')`. Trang chi tiết bắn pháo giấy; cây tô vàng `stats.achieved` tờ.
- **Bảng Ước Thành** `/uoc-thanh`: ước approved + progress achieved, mới thành trước (≤120). Ước riêng tư không lên bảng.
- `publicWish` trả `steps` (chỉ ước có uid) + `followCount`; trang chi tiết là ISR nên `WishJourney` gọi GET lấy số mới + `following` của mình.

### Cây của tôi (`lib/grove`, `lib/groveServer`, `/cay-cua-toi`, `/api/groves/*`)
- Cây ước KÍN cho một nhóm (lớp, gia đình, hội bạn, công ty). MỌI đường cần đăng nhập; ghi dùng `viewerFromRequest(req, true)`. Điều ước của cây nằm ở `groves/{gid}/wishes` — TÁCH HẲN khỏi `wishes` công khai nên không bao giờ lọt ra cây lớn / `/dieu-uoc` / tìm kiếm / sitemap / llms, và không qua hàng chờ duyệt.
- Quyền xem = `uid ∈ groves.memberUids` (server kiểm mỗi request). Người ngoài chỉ thấy thẻ xem trước (tên, người trồng, số người) khi có đúng mã link mời; sai mã = 404 như cây không tồn tại.
- Vào cây: (1) **link mời** `/cay-cua-toi/<id>?moi=<inviteCode>` → bấm Vào cây là thành viên ngay; chủ "Đổi link mời" thì link cũ hết hạn. (2) **email / mã người dùng** → `groveInvites` (pending) → người nhận bấm Vào cây ở `/cay-cua-toi` (không ai bị kéo thẳng vào nhóm). Lời mời email khớp bằng email Google ĐÃ XÁC MINH (`Viewer.email`).
- Chủ cây: đổi tên/giới thiệu, đổi link, mời người ra, gỡ ước bất kỳ, xoá cây (status deleted). Thành viên: treo ước, thả tim, gỡ ước của mình, rời cây.
- Thông báo: `grove-invite` (người được mời có tài khoản), `grove-join` (báo chủ / người mời), `grove-wish` (báo thành viên khác, id gộp `gwish__<gid>__<uid>` → 1 thông báo/cây/người, ước mới đè lên).

### Thông báo (chuông)
`NotificationBell` (góc phải hero của mọi trang `PageShell`; chỉ hiện khi đăng nhập). Trang chủ KHÔNG có chuông riêng: `AccountButton` dùng `useNotifications` — số chưa đọc trên avatar, mục "Thông báo" mở `NotificationPanel` ngay trong menu (nút quay lại). Server ghi `notifications` qua `lib/notify` (bắn-rồi-quên, lỗi không phá hành động chính) khi: hồi âm bài (báo chủ bài + những người đã hồi âm trước, tối đa 50) · ôm bài · bình luận điều ước · thả cảm xúc điều ước (đồng hành điều ước (báo chủ, lần đầu) · điều ước mình đồng hành qua chặng / đạt được (báo người đồng hành, `notifyFollowers` ≤400 người, lô 50) · ôm/cảm xúc dùng **id cố định** → mỗi người 1 thông báo/nội dung, bấm lại không spam). **Realtime rẻ**: mỗi lần ghi, `lib/notify` còn chạm doc nhỏ `notifyPing/{uid}` `{at}`; chuông (người ĐÃ đăng nhập) nghe ĐÚNG doc đó bằng `onSnapshot` (`lib/notifyPing`, Firestore client nạp lười — người chưa đăng nhập không bao giờ tải) → đổi thì `GET /api/notifications`. Snapshot đầu bỏ qua (bell tự tải khi mở trang / quay lại tab). Không poll định kỳ. `PATCH {id?}` đánh dấu đã đọc. KHÔNG push/email.

### Huy hiệu + nhiệm vụ (`lib/badges`, `lib/badgeServer`)
- `badges/{uid}` = `{ 'mo-loi'?: ts, pioneerNo?, stats: { comments, replies, reactions, hugs, posts, wishes } }`.
- **Người Mở Lời**: `PIONEER_LIMIT`=50 tài khoản ĐẦU TIÊN đăng bài Trải lòng (cấp trong transaction POST /api/forum, đếm `meta/counters.pioneers`; admin không nhận). Đăng xong `?huy-hieu=1` → lời chúc mừng ở trang bài.
- **Nhiệm vụ** (suy ra từ stats, không lưu riêng): Tri Kỷ (hồi âm 10 bài người khác), Người Kể Chuyện (5 bài), Người Gửi Lời Chúc (bình luận 10 ước người khác), Trao Yêu Thương (30 cảm xúc/ôm — mỗi ước/bài tính 1 lần: reactions tính khi doc `reactions/{uid}` mới tạo; ôm bỏ = giữ doc `on:false` chứ KHÔNG xoá để ôm lại không tính thêm), Người Gieo Ước (5 ước khi đăng nhập). `bumpStat` bắn-rồi-quên sau mỗi hành động.
- **Hiện cạnh tên**: `bestBadge` = cái đầu tiên đã mở theo `BADGE_ORDER`; `readBadge` lúc GHI rồi chép `badge` lên bài/hồi âm/bình luận (bình luận cũ giữ huy hiệu lúc viết). Không hiện cho nội dung ẩn danh / người giữ cây.
- **Hiển thị**: `components/ui/Badge` (màu theo loại) ở vé bài, trang bài, hồi âm, bình luận điều ước; trang cá nhân `/tai-khoan` có `BadgeQuests` (huy hiệu đang hiện + danh sách nhiệm vụ có thanh tiến độ + link đi làm) qua `GET /api/me/badges`. CTA đầu `/tam-su` (`WriteCta`) mời "Hãy là người mở lời" + thanh suất còn lại (`loadSiteStats()` → `pioneersLeft`).

### Nhãn dán + biểu cảm trong bình luận
`lib/stickers` (8 nhãn dán vẽ bằng ReactionIcon/Icon + chữ thư pháp, `components/ui/Sticker`) dùng ở `WishThread` và hồi âm diễn đàn. Doc chỉ lưu `sticker: <key>` (server chỉ nhận key hợp lệ); có nhãn dán thì chữ được trống. "Biểu cảm" chèn emoji vào CHỮ (là nội dung người dùng, không phải icon giao diện). **GIF chưa có** — cần khoá API GIPHY/Tenor.

### Điều ước (chính)
1. **Cây chỉ để ngắm (KHÔNG tải nội dung ước)**: `DataBridge` poll `GET /api/stats` (số lưu sẵn, 1 read; CDN 30s + memo 30s, 60s/lần khi tab hiện; lần đầu dùng lại preload) → `useScene.stats`. `WishPapers` treo `min(stats.approved, 200 mobile / 500 desktop)` tờ, vị trí **tất định theo thứ tự tờ** `anchorFor("p"+i, THEME_KEYS[i % n])` (ước mới chỉ thêm tờ, tờ cũ không nhảy); KHÔNG click (đã gỡ `WishCard`, `/api/wishes/tree`, hộp va chạm, hào quang mời bấm). Gửi ước đã duyệt → `bumpStats('approved')` → thêm 1 tờ ngay. Đọc ước ở `/dieu-uoc` (huy hiệu số đếm là link). Mỗi `theme` = một "zone" (ngọn cành), dây nối từ `tipFor` xuống tờ giấy.
2. **Ghi**: `Composer` validate client (`validateWish`) → `POST /api/wishes` → server: kiểm theme, `validateWish` (lọc từ), `rateLimit` theo IP. Sau đó đọc header `Authorization: Bearer <ID token>`:
   - **Có token hợp lệ** (đăng nhập Google/Facebook) → `getAdminAuth().verifyIdToken` → ghi doc `status:'approved'` + `uid` + `author=tên` → **hiện ngay** trên cây, KHỎI chờ duyệt. Ước có `uid` được đánh dấu `verified` (`publicWish` chỉ trả boolean, KHÔNG lộ uid) → thẻ đọc + vé `/dieu-uoc` **lấp lánh** (`Sparkles`) để khuyến khích đăng nhập.
   - **Không/ token lỗi** (ẩn danh) → ghi `status:'pending'` như cũ.
3. **Đếm (minh bạch hàng chờ)**: client KHÔNG đọc được `pending` (rules) và `store.wishes` bị giới hạn `MAX_RENDER` → số liệu lấy từ `GET /api/stats` (số lưu sẵn ở `meta/counters`, server). `DataBridge` poll 60s → `useScene.stats` → `WishStats` (dưới tiêu đề) + dòng "hiện có M điều ước đang chờ" trong `Composer` khi ẩn danh. Gửi xong `bumpStats()` cộng tạm (optimistic), toast ẩn danh báo **vị trí trong hàng chờ** (= pending + 1); lần poll sau tự sửa số.
   - Lọc từ + rate-limit GIỮ NGUYÊN cho cả hai (auto-approve chỉ bỏ qua hàng chờ tay).
3. **Duyệt**: `/admin` đăng nhập Google → gửi `Authorization: Bearer <idToken>` → `checkAdmin` (verifyIdToken + email đã xác minh ∈ `ADMIN_EMAILS`; dự phòng header `x-admin-secret`) → `GET /api/admin/wishes?status=&page=` / `PATCH` → đặt `approved`/`rejected`/`pending`/`funny` + `reviewedAt`/`reviewedBy`. **Xàm xí** (`funny`): không lên cây, không phải "bỏ" — admin bấm "Xàm xí…", ghi lí do (`funnyNote`) → hiện ở `/xam-xi` (`GET /api/wishes/funny`, không kèm tên người viết). Khi `approved`, client `onSnapshot` tự thêm tờ mới → cây cập nhật realtime.
4. **Xem tất cả** (`/dieu-uoc`, `WishesView`): trang KHÔNG Canvas, gọi `GET /api/wishes/list?page=&theme=&q=&date=&sort=` (Admin SDK) → phân trang **ở server**. 3 chế độ: (a) `q` là `#888`/`888` → `where('no','==')`; (b) `q` là chữ → `searchTokens(q)`, `array-contains` từ DÀI nhất trên `keywords` (cap 500) rồi lọc tiếp mọi từ + chủ đề + ngày + sort trong bộ nhớ (khớp NGUYÊN TỪ, không dấu: "toan" = "Toán", nhưng "toa" không khớp "toán"); (c) còn lại: `where status [+theme] [+createdAt trong ngày theo giờ VN]` + `count()` + `orderBy('createdAt','desc').offset().limit()`; sort "cũ nhất" = lấy đoạn tương ứng tính từ cuối rồi đảo. State qua URL để share link + nút back.
5. **Số thứ tự #N**: cấp lúc GỬI (cả ẩn danh/pending → bị bỏ thì danh sách công khai có "lỗ" số, chấp nhận) trong transaction với `meta/counters.wishNo`. Lần đầu chạy (chưa có counter) `ensureNumbering` đánh số mọi điều ước cũ 1..k theo `createdAt` (tất định → nhiều instance chạy song song vẫn ra cùng số) — gọi ở POST wishes, list, admin.
6. **Bình luận**: subcollection `wishes/{id}/comments`. **Admin bình luận** (email đã xác minh ∈ `ADMIN_EMAILS`, server tự nhận qua `viewerFromRequest().admin`) → lưu `staff:true`, KHÔNG lưu ảnh Google; GET trả `author = adminDisplayName()` (env `ADMIN_DISPLAY_NAME`, mặc định "Người giữ cây") đọc lúc trả về → đổi env là đổi tên cả bình luận cũ; UI có dấu triện + nhãn "Giữ cây". `WishThread` GET (kèm token nếu có để biết `mine`) / POST (bắt buộc đăng nhập). `commentCount` trên doc điều ước.
7. **Báo cáo**: `ReportButton` → `POST /api/reports` (bắt buộc đăng nhập; không báo nội dung của chính mình; mỗi tài khoản 1 lần/nội dung nhờ doc id `uid__wishId__commentId|wish`). `reportCount` tăng; đủ `AUTO_HIDE_REPORTS`=3 → điều ước về `pending` + `flagged` (rời cây ngay), bình luận `hidden` (+ giảm commentCount). Admin tab "⚑ Bị báo cáo": **Gỡ/Ẩn** (wish→rejected / comment hidden) hoặc **Bỏ qua** (flagged→approved lại, unhide); cả hai đánh dấu `reports.resolved`.

8. **Tài khoản / tiến độ** (`/tai-khoan`): `GET /api/me/wishes` (Bearer token → `where('uid','==')`, mọi trạng thái duyệt) · `PATCH` `{id, progress}` chỉ khi `doc.uid === viewer.uid`. `progress` là của NGƯỜI VIẾT, tách bạch với `status` (của admin). Dấu "Đã đạt" hiện công khai trên vé `/dieu-uoc` + trang chi tiết (chỉ khi approved). Ước ẩn danh không có uid → không quản lí được. Lối vào: `AccountButton` (hình người, góc trên-phải trang chủ), NavDock, link "Ước của tôi" trong Composer.

9. **Trang chi tiết + chia sẻ** (`/dieu-uoc/[no]`): server đọc theo `no` (Admin SDK) → ISR. Link chia sẻ = `https://cayuocnguyen.io.vn/dieu-uoc/<no>`; ứng dụng thứ 3 đọc `og:*`/`twitter:*` + ảnh `opengraph-image` riêng (skin + dấu Đã đạt). Lối vào: vé `/dieu-uoc`, "Trang điều ước" ở `/tai-khoan`.

10. **Cảm xúc**: `Reactions` POST `/api/reactions` → transaction (doc `reactions/{uid}` + `reactions.<kind>` ±1 trên điều ước) → client cập nhật số ngay; cây thấy số mới ở lần tải trang sau (cache 60s). Trang chi tiết (ISR) KHÔNG revalidate theo cảm xúc (số có thể cũ ≤5 phút cho người khác).
11. **Khoá tài khoản** (`/admin` → Người dùng): Auth `disabled` + thu hồi phiên. Mọi đường GHI gọi `viewerFromRequest(req, true)` / `verifyIdToken(token, true)` → tài khoản bị khoá bị từ chối ngay (POST điều ước trả 403); đường đọc không kiểm (đỡ 1 lượt gọi Auth).

**Đăng nhập (Google/Facebook):** `AuthBridge` (`onAuthStateChanged`) → `useScene.user`. `Composer` hiện nút đăng nhập Google/đăng xuất (nút Facebook **tạm ẩn** vì provider Facebook chưa bật trên Firebase — `signInFacebook` vẫn giữ trong `lib/auth.ts`); khi gửi, đính `getIdToken()` vào header. Client KHÔNG bao giờ tự ghi Firestore — server `verifyIdToken` mới là nơi quyết định `approved`.

Chưa cấu hình Firebase: `loadAuth()`/`loadDb()` trả null, `/api/stats` đếm `SEED_WISHES`, Composer ẩn nút đăng nhập; `/api/wishes` trả 503 gọn; `/api/wishes/list` phân trang SEED trong JS.

### Thời tiết
KHÔNG gọi API thời tiết, KHÔNG có nút chuyển. `DataBridge` mỗi phút: `skyPhase()` (giờ VN, `?sky=` ghi đè để xem thử; `?wx=clear|cloud|rain|night` ép thời tiết cảnh cây để QA) = night → `'night'`, còn lại dùng `randomDayWeather()` (random lúc vào trang, đổi lại sau 15') → `useScene.setCond(cond)` + **`windRef.target = randomWind(cond)`** (lib/runtime). `useCondition()` = `cond`. `WeatherPanel` chỉ hiện icon + giờ VN. `SkyBackdrop`/`SceneEnv` đọc điều kiện đổi nền trời, đèn, fog, bật/tắt mưa. Màu trời/núi xa/mây/biển mây đi qua `lib/skyPalette` (`skyUniforms`, SceneEnv lerp mỗi frame → đổi thời tiết chuyển mượt, không tạo lại material).

### Gió (mỗi frame, KHÔNG re-render)
`SceneEnv` mỗi frame ease `windRef.current → windRef.target`. Các thành phần đọc `windRef.current`:
- Cỏ/cỏ lau/trúc: **GPU** — `makeWindMaterial(...).tick(time, wind)` chỉ set 1 uniform/frame (vertex shader uốn đỉnh). Đây là lý do cỏ dày vẫn mượt mobile.
- DecorPapers/WishPapers/Blossoms/Dew/Critters: cập nhật ma trận/điểm bằng JS (số lượng nhỏ, giảm theo mobile).

## 5. Hiệu năng mobile (nguyên tắc CỐT LÕI)

- **InstancedMesh** cho cỏ, lau, hoa, giấy (1 draw call/loại).
- **Gió cỏ chạy GPU** (lib/windMaterial) thay vì JS từng instance.
- Số lượng giảm theo `useIsMobile()` (ví dụ cỏ 850→280, bướm 6→3, sương 55→22).
- `dpr` cap (mobile 1.5), `antialias` chỉ desktop, `AdaptiveDpr` (drei) tự hạ chất lượng khi tụt FPS.
- Texture (hoa, cánh bướm, chim glow) **vẽ bằng canvas, dùng chung**, không tải asset ngoài.
- **Giấy treo cây lắc trên GPU** (lib/paperMaterial): ma trận instance đặt 1 lần, không còn vòng JS ghi ~630 ma trận/khung.
- **ContactShadows chỉ vẽ 6 khung đầu** (`frames={6}`, mobile RT 512) rồi giữ ảnh bóng; shadow map mặt trời 1024 trên mobile (2048 desktop), `PCFShadowMap`.
- Khi thêm hiệu ứng mới: ưu tiên instancing + GPU; nếu dùng JS `useFrame` thì giữ số lượng nhỏ và scale theo mobile.

## 6. Mô hình dữ liệu Firestore (`wishes`)

```ts
{ no: number,            // số thứ tự #N (cấp lúc gửi, xem meta/counters)
  text: string(<=160), theme: ThemeKey, author?: string,
  keywords: string[],    // searchTokens(text): từ bỏ dấu, cho tìm kiếm array-contains
  uid?: string,  // có khi gửi bởi người đăng nhập Google/Facebook (-> auto-approve)
  held?: true, heldWord?: string, // người đăng nhập nhưng có chữ nhạy cảm (lib/profanity reviewWord) -> pending chờ đọc; /tai-khoan hiện "Chờ người giữ cây đọc qua", admin thấy chữ khớp; xoá khi admin xử lý
  status: 'pending'|'approved'|'rejected'|'funny'|'private', createdAt: serverTimestamp,
  // 'private' = CHỦ chọn riêng tư (chỉ ước có uid): mọi truy vấn/rules `status=='approved'` tự loại ra; mở qua link bí mật
  image?: { url, w, h, path }, // ảnh đính kèm (chỉ người đăng nhập, 1 ảnh, WebP do server nén); đọc qua readWishImage (chỉ nhận URL *.public.blob.vercel-storage.com hoặc firebasestorage, KHÔNG trả path)
  shareKey?: string,     // 22 ký tự base64url, tạo lần đầu chuyển riêng tư, GIỮ khi về công khai (link cũ redirect sang /dieu-uoc/<no>)
  flaggedFrom?: 'approved'|'private', // trạng thái trước khi tự ẩn do báo cáo -> admin Bỏ qua/Duyệt trả về đúng chế độ
  funnyNote?: string,    // chỉ khi status 'funny': lí do không duyệt RIÊNG (admin ghi), hiện công khai ở /xam-xi
  funnyGroup?: string,   // id "bộ xàm xí" (funnyCollections) -> không có funnyNote thì dùng lí do chung của bộ
  commentCount: number, reportCount: number,
  progress?: 'trying'|'achieved', // CHÍNH người viết tự đánh dấu ở /tai-khoan (thiếu = trying); publicWish chỉ trả `achieved` boolean
  achievedAt?: serverTimestamp,   // khi đánh dấu achieved (xoá khi về trying)
  steps?: { t: string, done: boolean, at: number /*ms*/ }[], // HÀNH TRÌNH ≤7 chặng do chủ đặt (lib/journey); publicWish chỉ trả khi có uid
  followCount?: number,  // số người đang đồng hành (wishes/{id}/follows/{uid} { on, createdAt, updatedAt } — bỏ = on:false, không xoá)
  reactions?: { heart?: n, clover?: n, star?: n }, // số cảm xúc (publicWish trả số, không lộ ai thả)
  skin?: WishSkinKey,             // giao diện trang /dieu-uoc/[no] do chủ nhân chọn (chỉ có hiệu lực khi có uid; publicWish trả `skin`)
  frame?: WishFrameKey,           // khung trang trí (lib/wishFrames) — như skin: chủ nhân chọn, chỉ có hiệu lực khi có uid; hiện ở trang chi tiết + thẻ đọc trên cây + vé /dieu-uoc (bản thu nhỏ: chỉ viền + góc)
  flagged?: boolean,     // true = TỰ ẩn do đủ báo cáo (status về pending), chờ admin
  reviewedAt?: serverTimestamp, reviewedBy?: string }  // ghi khi admin đổi trạng thái

// funnyCollections/{id}  ("bộ xàm xí", chỉ Admin SDK; rules mặc định chặn client)
{ title, note /* lí do chung */, wishIds: string[2..6], createdAt, createdBy }
// Tờ trong bộ có wishes.funnyGroup = id bộ, CHỈ hiện ở tab Bộ sưu tập (không lặp ở Từng tờ); funnyNote riêng không bắt buộc.
// Tờ rời trạng thái 'funny' (PATCH khác) -> xoá funnyGroup + funnyNote, tự bị lọc khỏi bộ lúc đọc; bộ hết tờ thì ẩn.

// wishes/{id}/reactions/{uid}  { heart?: true, clover?: true, star?: true, updatedAt } — mỗi tài khoản 1 doc; chỉ Admin SDK
// wishes/{id}/comments/{cid}
{ text: string(<=300), uid, author, photo?, hidden: boolean, reportCount: number, createdAt }
// reports/{uid__wishId__commentId|wish}
{ type: 'wish'|'comment', wishId, commentId: string|null, uid, reporter, reason, resolved, resolution?, resolvedBy?, createdAt }
// meta/counters
{ wishNo: number,  // số lớn nhất đã cấp
  approved, pending, achieved, posts: number,  // số đếm toàn trang LƯU SẴN (lib/siteStatsServer), FieldValue.increment ở mọi đường đổi trạng thái
  statsAt: Timestamp }  // lần đếm lại gần nhất (count()), quá 24h thì đếm lại -> tự chữa lệch

// CÂY CỦA TÔI (lib/grove) — chỉ Admin SDK
// groves/{gid} { name, desc, ownerUid, ownerName, inviteCode, memberUids: string[≤200], memberCount, wishCount, status 'live'|'deleted', createdAt, lastWishAt, deletedAt? }
// groves/{gid}/members/{uid} { name, photo, role 'owner'|'member', joinedAt }
// groves/{gid}/wishes/{wid} { text, theme, uid, author, photo, hearts, createdAt } · …/hearts/{uid} { at }
// groveInvites/{gid}__{uid | e_<sha256(email)[:24]>} { groveId, groveName, toUid|null, toEmail|null, fromUid, fromName, status 'pending'|'accepted'|'declined'|'expired', createdAt, answeredAt? }
// userCodes/{CODE8} { uid, createdAt } · profiles/{uid} { code }

// wishLimits/{u_<uid> | ip_<sha256(ip)>}  (lib/wishLimit, chống spam)
{ times: number[] /*ms, 24h gần nhất*/, shortTimes: number[], recent: string[] /*dấu vân tay bỏ dấu*/, updatedAt }
```
`comments`, `reports`, `meta`, `wishLimits` KHÔNG có rule → client không đọc/ghi được (mọi thứ qua API + Admin SDK).
Rules (`firestore.rules`): client `read` chỉ khi `status=='approved'` (hiện KHÔNG còn client nào đọc — giữ cho bản cũ đang cache); `write:false` (mọi ghi qua Admin SDK). Trang `/dieu-uoc` (`/api/wishes/list`) phân trang ở server, DÙNG `orderBy('createdAt')` + `where` → cần composite index, khai báo ở `firestore.indexes.json` (xem Gotchas).

### Firestore `forumPosts` (Gốc Cây Tâm Sự) + `forumReports` + `notifications`

- `body` lưu CHỮ THUẦN có ký hiệu Markdown tối giản (xem `RichText`); trích đoạn/meta/JSON-LD dùng `stripFormat` (lib/forum).
- Ảnh bài: POST /api/forum nhận multipart (`images` ×≤3, client `shrinkImage` 1600px; tổng ≤4,4 MB vì Vercel giới hạn 4,5 MB) -> `toWebp` 1280px q74 -> Blob `forum/{postId}/{i}.webp`; rate-limit 9 ảnh/giờ/tài khoản; ghi bài lỗi thì xoá ảnh; người viết gỡ bài -> xoá ảnh (admin ẩn thì giữ). Danh sách chỉ trả `imageCount` (icon máy ảnh trên vé), trang bài hiện `PhotoSlider`. `authed()` chỉ gắn Content-Type JSON khi body là chuỗi (FormData để trình duyệt tự đặt boundary).
- Khối mời viết bài (`WriteCta`, "Hãy là người mở lời") có nút ✕: ẩn vĩnh viễn trên máy đó qua localStorage `wish-tree:forum-cta-hidden`='1' (mặc định ẩn tới khi đọc xong localStorage để không nháy).
- **Chống đăng trùng**: POST /api/forum trả lại bài đã có nếu cùng uid + cùng tiêu đề + nội dung trong 10 phút (`duplicate: true`); ComposeView khoá nút bằng ref + GIỮ khoá sau khi đăng thành công tới lúc chuyển trang (trang bài mới dựng lần đầu chậm, mở khoá sớm -> người dùng bấm lại; 30/11/2026 có 3 bài trùng #2–#4, đã XOÁ HẲN #2 #3, giữ #4 nhiều ôm nhất).
- `pinned: true` -> `pinFirst()` đưa lên đầu danh sách (sau lọc chủ đề + sắp xếp, trước chia trang); admin bật/tắt ở tab Tâm sự → "Bài mới nhất" (PATCH action pin/unpin).
- Xem Trải lòng ở local khi CHƯA có khoá Admin: `npm run dev` đọc bài mẫu từ `.dev-preview/forum.json` (gitignore; mảng doc forumPosts dạng phẳng, `createdAt` ISO) qua `devPreviewPosts()` trong lib/forumServer — production luôn bỏ qua.
- Bài #1 "Kể câu chuyện trước, rồi hãy ước" của Người giữ cây (`staff:true`, không uid, ghim) được ghi thẳng qua Firestore REST ngày 30/11/2026.
```ts
forumPosts/{id}: { no, title, body, topic: TopicKey, uid, author, photo?, anon: bool, staff?, pinned?, images?: {url,w,h,path}[] (≤3), wishId?, wishNo?,
  status: 'live'|'hidden'|'deleted', flagged?, replyCount, hugCount, reportCount, createdAt, lastActivityAt }
forumPosts/{id}/replies/{id}: { text, sticker?, uid, author, photo?, anon, op, staff?, hidden, reportCount, createdAt }
forumPosts/{id}/hugs/{uid}: { on: bool, createdAt }  // bỏ ôm = on:false (không xoá)
forumReports/{uid__postId__replyId|post}: { type, postId, replyId, uid, reason, resolved, createdAt }
badges/{uid}: { 'mo-loi'?: ts, pioneerNo?, stats: { comments, replies, reactions, hugs, posts, wishes } }
notifications/{id}: { uid (người nhận), type (… | wish-follow | wish-step | wish-achieved | wish-approved | wish-declined), actor|null, href, title, text, read, createdAt }
meta/counters.postNo, .pioneers  // số #N bài, số huy hiệu Người Mở Lời đã cấp
wishes/{id}/comments/{id}.sticker?  // nhãn dán bình luận điều ước
```
Client không có rule đọc → mọi thứ qua API (Admin SDK).

## 7. Biến môi trường (`.env.local`, mẫu `.env.local.example`)

- `NEXT_PUBLIC_FIREBASE_*` (6 biến) — client đọc Firestore (công khai, an toàn).
- `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` — Admin SDK (server-only). Code xử lý `\n` an toàn (`.replace(/\\n/g,'\n')`).
- `ADMIN_EMAILS` — (tuỳ chọn) email Google được vào `/admin`, phân tách dấu phẩy; mặc định `khuctruonghuy2000@gmail.com` (hardcode trong `lib/adminAuth.ts`).
- `ADMIN_SECRET` — (tuỳ chọn) mã dự phòng cho API admin qua header `x-admin-secret`; UI không còn ô nhập mã.
- `ADMIN_DISPLAY_NAME` — (tuỳ chọn) tên hiển thị khi admin bình luận; mặc định "Người giữ cây".
- `BLOB_READ_WRITE_TOKEN` — token Vercel Blob (nơi lưu ảnh: đại diện, điều ước, bài Trải lòng). Tạo Blob store ở Vercel > Storage, nối vào project là Vercel tự thêm biến; local thì chép vào `.env.local`. Thiếu biến này thì upload ảnh báo 503 (trừ khi có Firebase Storage bên dưới).
- `FIREBASE_STORAGE_BUCKET` — (dự phòng, chỉ khi không có Blob) bucket Firebase; bỏ trống thì dùng lại `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`. Cần **bật Storage** trong Firebase Console (bucket mặc định yêu cầu gói Blaze). Service account Admin SDK mặc định đã có quyền ghi.

**Đăng nhập Google/Facebook KHÔNG cần biến env mới** — dùng lại `NEXT_PUBLIC_FIREBASE_*` (client) + creds Admin (`verifyIdToken`). Nhưng **CẦN cấu hình Firebase Console**: bật provider Google & Facebook (Facebook cần tạo Facebook Developer App, dán App ID/secret + OAuth redirect), và thêm **Authorized domains** (localhost + domain Vercel). Presence phòng Rừng Trúc vẫn ẩn danh, không liên quan Auth này.

Vercel: import `.env.local` khi tạo project.

## 8. Gotchas (đọc trước khi sửa)
- **Chống spam ước**: `rateLimit` in-memory chỉ chặn trong 1 instance (Vercel có nhiều) → luật thật nằm ở `lib/wishLimit` (Firestore, trong transaction cấp số, đọc TRƯỚC mọi ghi). Ước bị admin gỡ/từ chối vẫn tính vào hạn mức. Đổi ngưỡng ở `WISH_LIMITS`; đổi độ dài tối thiểu ở `MIN_WISH_LEN`/`MIN_WISH_WORDS` (client Composer dùng chung `validateWish`, hiện bộ đếm `.cmp-min`). **1 ước công khai / người**: `findPublicWish` (lib/wishServer) chặn ở POST /api/wishes (gửi công khai) và PATCH /api/me/wishes (riêng tư → công khai); riêng tư không giới hạn; admin duyệt/ước ẩn danh không bị chặn. Check ngoài transaction — gửi song song đã bị luật cách ≥60s của wishLimit chặn.
- **Trang chủ ≤480px**: cột phải `.wx` (giờ / tài khoản) xếp DỌC + `.brand` có max-width chừa ~96px, tiêu đề nhỏ lại — thêm nút vào `.wx` thì kiểm lại tiêu đề không bị đè ở 390px.
- **Diễn đàn/thông báo KHÔNG dùng composite index**: `livePosts` đọc ≤800 bài theo `createdAt` rồi lọc `status`/chủ đề trong bộ nhớ; `notifications`/`forum/mine` chỉ `where uid==` rồi sort bộ nhớ. Khi bài > ~800 hoặc thông báo/người > 60 thì thêm index (status,createdAt) / (uid,createdAt) và query thẳng. Memo `livePosts` là theo instance (15s) — instance khác có thể trễ ≤15s.
- **Bài ẩn danh vẫn lưu `uid` + `author`** (để chủ quản lí, admin xử lý vi phạm); chỉ `publicPost`/`publicReply` giấu. Đừng trả thẳng doc ra client.
- **PageShell tự mount `AuthBridge` + `NotificationBell`** — trang con không cần mount AuthBridge nữa (mount trùng vô hại).
- **Nối lưới Ground ↔ FarLands**: Ground (vuông 150m) chỉ hiện tới r≈63 — ngoài `GROUND_FADE_R` đỉnh lưới tụt 10m xuống DƯỚI lưới xa; lưới xa ở mép trong hạ 0,3m để nằm dưới Ground (không z-fight) và màu mép về tông cỏ (`NEAR`). `farHeight` PHẢI dùng `terrainHeight(x, -z)` (lưới Ground lật trục z) nếu không mép nối lệch cao độ. StonePath chỉ chạy tới r=58.
- **Thông/đá quanh đỉnh đặt ở r ≥ 22–24** vì camera giờ quỹ đạo ở r 8–19 ngang tầm cây — vật cao trong vòng đó sẽ che/đâm xuyên camera.
- **FarLands dựng DẦN trên main thread** (tổng ~0,4s desktop / ~0,7s điện thoại, chia lát `BUDGET_MS`=6ms/khung, sau màn chờ). Tăng NR/NA hoặc số cây → núi hiện chậm hơn, không gây giật. Đừng chuyển về useMemo đồng bộ (chặn màn chờ). Núi xa KHÔNG có trong `SceneWarmup` nên shader của nó biên dịch lúc vành đầu hiện.
- **Mây atlas: mọi búp phải nằm TRỌN trong ô** (ép tâm theo nửa bề ngang thật `r*sx`, chừa lề) + shader mờ dần sát mép billboard. Búp tràn mép ô bị clip -> mây "cụt" thẳng đứng hai đầu.
- **Núi không được có "nét" gãy**: mọi phép gộp cao độ trong `farTerrain` dùng `smax`/`smin` + profile liên tục (`exp(-u⁴)`), ridged noise dùng |q| mềm. Dùng `Math.max/min` hoặc profile cắt cụt (u<1 ? … : 0) sẽ lộ vệt gấp trên sườn. Đừng thêm lại mặt phẳng biển mây (cắt qua núi thành vệt trắng).
- **Cảnh xa (trời/núi/mây/biển mây) dùng ShaderMaterial tự viết, `fog:false`**, tự pha màu không khí bằng `skyUniforms` (lib/skyPalette). Muốn đổi màu trời theo thời tiết → sửa `PALETTES`, KHÔNG sửa từng material. Shader tự viết phải kết thúc bằng `SHADER_OUTRO` (tonemapping + colorspace) để khớp tông với phần cảnh lit. Truyền `{...skyUniforms}` (giữ CHUNG object uniform, đừng clone). Vòm trời đặt `gl_Position.z = w` nên bán kính vượt `camera.far` vẫn vẽ; camera far = 450 vì lớp núi ngoài cùng tới r≈300. Đổi `RINGS[0]` sẽ xê dịch thiền viện (`peakCenter(0,2)`).
- **Cảnh nền `.pg-land` dùng `aspect-ratio` theo viewBox** (KHÔNG đặt `height` cố định: `slice` sẽ cắt ngọn thông); mỗi path có thêm khối tô đặc dưới y=320 (`overflow: visible`) để khi trồi lên theo cuộn không hở đáy. `--sy` có trần 900px, ghi trong rAF. Độ cao từng lớp chỉnh bằng thuộc tính `scale` (far 1.32 / mid 1.06 0.9 / near 0.94, gốc ở đáy) — tách khỏi `transform` parallax.
- **Đèn trời ở PageShell bấm được dù nằm SAU lớp cuộn `.pg-scroll`:** click trên vùng không tương tác → `document.elementsFromPoint` tìm `.ld-lift` (đèn có `pointer-events:auto` trong `.pg-sky` none để được dò trúng); bỏ qua nếu `.pg-sheet` đè lên. Nâng đèn bằng `--lift` trên lớp `.ld-lift` riêng (KHÔNG đụng transform của animation bay `.ld-lantern`/lắc `i`). Ghi thẳng DOM, không setState.

- **CTA đăng nhập ở bản dev không Firebase**: `Composer` hiện khối đăng nhập khi `isFirebaseConfigured` HOẶC `NODE_ENV !== 'production'` (để xem giao diện khi chưa có `.env.local`); bấm Google lúc đó chỉ báo toast. Prod thiếu Firebase thì vẫn ẩn.
- **ESLint**: Next 16 bật rule React-Compiler (`purity`/`immutability`/`set-state-in-effect`) báo nhầm với code Three.js (Math.random trong useMemo, mutate buffer trong useFrame). Đã **tắt cho `components/three/**`** + vài file UI trong `eslint.config.mjs`. Đừng "sửa" các cảnh báo này bằng cách viết lại — chúng cố ý.
- **Loader màu nước**: `WishTreeCanvas.onCreated` đợi 2 rAF rồi `setSceneReady(true)` → Loader mới loang mở. Nền giấy + chữ + con dấu vẽ **1 lần** vào canvas 2D (đợi `document.fonts.ready`, đo vị trí chữ HTML để vẽ đúng chỗ, rồi crossfade) → làm texture cho fragment shader (1 tam giác full màn hình, ~3.2s, xong thì `loseContext`). Lòng vết trong suốt đi **trễ** sau mép màu (2 ngưỡng `t` và `t-.2`) để luôn thấy dải màu loang. **KHÔNG bật `gl.BLEND`** (canvas `premultipliedAlpha:false`) — bật sẽ ra viền tối quanh vùng trong suốt.
- **Firebase Auth – Authorized domains**: mọi tên miền chạy app (`cayuocnguyen.io.vn`, `www.` nếu có, domain `*.vercel.app`, `localhost`) PHẢI có trong Firebase Console → Authentication → Settings → Authorized domains; thiếu → popup Google đóng ngay, lỗi `auth/unauthorized-domain` (Composer toast báo riêng theo mã lỗi).
- **Xem thử lấp lánh khi dev**: chưa có `.env.local` (không Firebase) thì chỉ có `SEED_WISHES`; ở `NODE_ENV !== 'production'` các tờ mẫu #1, #4, #7 được đặt `verified: true` để thấy hiệu ứng `Sparkles`. Prod luôn false.
- **Trang cuộn được**: `html, body { overflow: hidden }` (cho Canvas 3D) → mọi trang nội dung dài (`/dieu-uoc`, `/ky-nang`, `/admin`, trang pháp lý) phải tự có khung `position: fixed; inset: 0; overflow-y: auto`, nếu không sẽ KHÔNG cuộn được.
- **Canvas SSR**: phải `dynamic(..., { ssr:false })` từ client component (HomeClient). Không import trực tiếp ở server component.
- **Firebase client: chỉ Auth + 1 doc chuông, đều nạp LƯỜI**: `lib/firebase.client.ts` chỉ import tĩnh `firebase/app`; Auth (~36KB gz) qua `loadAuth()`, Firestore (~170KB gz) qua `loadDb()` CHỈ khi đã đăng nhập (chuông `notifyPing`). Mọi dữ liệu khác qua API route. **ĐỪNG** `import { ... } from 'firebase/firestore' | 'firebase/auth'` (giá trị, không phải `import type`) ở file client — sẽ kéo cả SDK vào JS ban đầu. Kiểm tra: `npm run build` rồi `grep -l "WebChannel\|identitytoolkit"` trên các chunk liệt kê trong `.next/server/app/<trang>.html` → phải rỗng.
- **Popup đăng nhập phải mở NGAY trong cú bấm**: Safari/iOS chặn popup mở sau một `await`. Auth nạp lười nên `signInGoogle` dùng `authIfLoaded()` (đồng bộ; AuthBridge nạp sẵn lúc vào trang) để gọi `signInWithPopup` không qua `await`. Nơi gọi `signInGoogle()` cũng KHÔNG được `await` thứ gì trước nó.
- **Cây KHÔNG tải ước (đỡ phí đọc)**: trang chủ chỉ gọi `/api/stats` (1 read doc meta/counters, cache 30s) → lượt đọc Firestore không phụ thuộc số người xem lẫn số ước. ĐỪNG thêm lại việc tải nội dung ước cho cây / onSnapshot ở client; muốn đọc thì dẫn sang `/dieu-uoc`.
- **Ảnh tĩnh nhẹ**: `app/icon.png` (192px) + `app/apple-icon.png` là PNG palette (sharp `png({palette:true})`), chim Lạc là `public/chim-lac.webp` (~9KB). Thêm ảnh mới → nén trước (webp/palette), đừng commit PNG/JPG gốc nặng.
- **Chim Lạc**: `public/chim-lac.webp` là ảnh ĐEN/nền TRẮNG; nền trắng được bỏ bằng `mix-blend-mode: multiply` (xem `.composer-head .lac`, `.lac-watermark` trong globals.css, dùng ở `LacBird.tsx`). Muốn đổi màu chim cần CSS filter. Lưu ý: ẢNH OG/favicon KHÔNG dùng file này (chim Lạc vẽ lại bằng SVG silhouette vì satori không hỗ trợ `mix-blend-mode` để bỏ nền trắng).
- **Ảnh OG + icon sinh động (next/og)**: `app/opengraph-image.tsx` vẽ bằng satori — chỉ hỗ trợ flexbox + inline-style + `<svg>` cơ bản (KHÔNG `mix-blend-mode`, gradient text, filter…). Chữ Việt có dấu cần **nhúng font TTF** đọc bằng `readFile(join(process.cwd(),'app/_fonts/...'))` — font mặc định Geist thiếu dấu. Đổi tiêu đề/khẩu hiệu thì sửa trực tiếp trong file; test bằng `curl localhost:3000/opengraph-image -o og.png`. **Ảnh OG trang chủ phải giữ cây + tên trong vùng vuông giữa (x 285–915)**: Google AI/Messenger cắt ô vuông ~136px ở giữa. Nền `public/og/home-scene.jpg` là ảnh chụp cảnh 3D thật ở 1200×630 (Playwright, ẩn UI bằng CSS `body *{visibility:hidden} canvas{visibility:visible}`, nén bằng sharp) — đổi cảnh/cây thì chụp lại. `twitter-image.tsx` chỉ re-export. **Logo**: gốc `public/logo.png` (512×512, cũng là logo trên Google OAuth consent screen — bản 120×120); `app/icon.png` + `app/apple-icon.png` là bản thu nhỏ (xuất bằng `sharp`). Đổi logo → xuất lại cả 3 file. OG nhúng logo dạng data URL (`readFile` → base64) vì satori không đọc đường dẫn tương đối.
- **Giấy treo cây lắc trong shader** → `InstancedMesh` không biết vị trí thật lúc lắc: sau khi đặt ma trận phải `computeBoundingSphere()` + nới bán kính (đã làm), và geometry phải có attribute `aSwing` đủ `count` phần tử (dựng lại geometry khi đổi số tờ). Muốn đổi kiểu lắc → sửa GLSL `SWING` trong `lib/paperMaterial`, KHÔNG quay lại setMatrixAt mỗi khung. `paperUniforms` được DecorPapers cập nhật (luôn mount) — bỏ DecorPapers thì chuyển useFrame đó sang chỗ khác.
- **ContactShadows `frames={6}`**: bóng tán là ảnh chụp lúc mở cảnh. Thêm vật lớn mới cạnh gốc cây/đổi hình cây mà muốn có bóng mềm thì phải mount nó cùng lúc cảnh (không lazy), hoặc đổi `key` của ContactShadows để chụp lại.
- **Sửa `lib/agentContent.ts` mà `next dev` vẫn trả Markdown/llms cũ**: route handler giữ module cũ — kiểm bằng `npm run build && next start`, đừng tưởng code sai.
- **Khối "Đọc tiếp" / "Đọc thêm"** dựng ở server trong ISR (5 phút ước / 2 phút bài) → ước/bài mới xuất hiện ở trang khác chậm tối đa 1 chu kỳ ISR; chấp nhận được. `getWishMore`: MỖI truy vấn tự bắt lỗi (`safe`) — 1 truy vấn hỏng chỉ mất phần đó (12/2026 prod mất CẢ khối vì `Promise.all` hỏng theo truy vấn 'ước sau'). `limitToLast` = Firestore chạy thứ tự ngược → cần index chiều ngược lại (đã thêm `(status ASC, createdAt ASC)`; nhớ `firebase deploy --only firestore:indexes`).
- **Lớp phủ trong suốt chặn chạm**: khung `.navdock` cao ~550px kể cả khi menu đóng → đặt `pointer-events: none` cho khung, chỉ nút/mục đang hiện nhận chạm (từng che dải "Vừa treo" trên mobile + một mảng canvas). Bảng viết `.composer` đóng = trượt khỏi màn hình + `visibility: hidden` (trễ 0.5s cho hết trượt) để Tab / trình đọc màn hình không tới nút bên trong.
- **"Hôm nay" ở `/dieu-uoc`** = cùng ngày lịch giờ VN (`vnDay`, UTC+7), KHÔNG phải "trong 24 giờ".
- **Click vs xoay**: `CalligraphyDesk` onClick bỏ qua nếu `pointer.moved > 7` (lib/runtime) để không mở khi đang orbit.
- **Tờ ước trên cây KHÔNG còn bấm được (12/2026)**: đã gỡ hộp va chạm `hitRef` + `onClick`; các mục Nhật ký lỗi về bấm tờ giấy bên dưới chỉ còn giá trị lịch sử.
- **Vị trí điều ước tất định**: dựa trên `anchorFor(id, theme)` — đừng đổi seed/PRNG nếu không muốn mọi tờ đổi chỗ.
- **Nhãn "Câu chuyện" trên điều ước**: doc ước lưu sẵn `storyNo` = số bài Trải lòng ĐANG HIỆN mới nhất gắn ước (`syncWishStory` ở `lib/forumServer`, 1 query `wishId` + 1 ghi) — gọi ở đăng bài, xoá bài, admin ẩn/hiện, tự ẩn do báo cáo; `revalidatePost(no, wishNo)` làm mới luôn trang ước. Lưu sẵn nên danh sách /dieu-uoc không phải đọc forumPosts. Thêm đường đổi trạng thái bài mới -> nhớ gọi `syncWishStory`.
- **Lọc từ**: `lib/profanity.ts` cố ý GIỮ DẤU và khớp theo TỪ nguyên vẹn để tránh chặn nhầm ("buổi", "lớn", "ngủ"…). Hàng chờ duyệt là lớp chặn thứ hai. **Admin (ADMIN_EMAILS) viết thì KHÔNG lọc từ**: validator nhận `{ skipWords }` — server đặt `viewer.admin` (bài/hồi âm Trải lòng, bình luận ước) hoặc `isAdminEmail` (`/api/wishes`, admin còn bỏ luôn `reviewWord` chờ duyệt); client luôn `skipWords: true` vì chỉ server biết ai là admin (người thường vẫn bị server chặn, cùng câu báo). Cụm cấm như "con chó" chặn nhầm cả "con chó vàng" nên cần lối này.
- **Đặt vật thể ngoài đỉnh phẳng** (thông, nhà, đá): PHẢI lấy y từ `terrainHeight(x,z)` (`lib/terrain`) nếu không sẽ lơ lửng/chìm vào sườn dốc. Đỉnh phẳng có bán kính `rEdgeAt(ang)` (~6.7–11.3); để vùng cây/cỏ/bàn gọn trong rìa, vật nền (rừng/xóm) đặt từ r≈16 trở ra.
- **HỆ BÁM ĐẤT ("trọng lực" nhẹ)**: MỌI vật đặt trên đất phải lấy Y từ `groundHeight(x,z)` (KHÔNG hardcode `y=0`). Vật rải trên sườn nên nghiêng theo `slopeQuaternion(x,z,blend)` (quay +Y về pháp tuyến `terrainNormal`, `blend` 0.5–0.6 để nghiêng vừa) cho cảm giác trọng lực tự nhiên. **Tính 1 LẦN lúc dựng cảnh** (bake vào ma trận instance trong `useLayoutEffect`/`useMemo`), KHÔNG gọi mỗi frame → 0 chi phí runtime, an toàn mobile. KHÔNG dùng engine vật lí thật (rapier/cannon) — thừa cho cảnh tĩnh + vi phạm nguyên tắc no-lag.
- **Cảnh tĩnh phải TẤT ĐỊNH (không đổi giữa các lần load)**: cỏ/cỏ lau/hoa (Meadow), rừng thông (Scenery), tán lá + cành (Foliage), tảng đá (Ground) đều rải bằng `mulberry32(seed)` với **seed cố định**, KHÔNG dùng `Math.random` trực tiếp. `makeRock(seed)` và `makeBranch({rng})` nhận nguồn ngẫu nhiên qua tham số. Đừng thay lại bằng `Math.random` (sẽ làm cảnh nhảy mỗi lần tải).
- **Thiền viện ở xa (~r80)**: glow sprite dùng `sizeAttenuation:false` để giữ kích thước/vùng-chạm ổn định trên màn dù xa; click bỏ qua nếu `pointer.moved > 7` như các onClick khác.
- **Asset Poly Haven** (public/scene/, CC0). Mô hình CÂY của Poly Haven là scan hàng trăm MB → KHÔNG dùng cho web; rừng xa tự dựng. Đá: `--simplify-ratio 0.06 --simplify-error 0.01` (boulder_01 không giảm được, đã bỏ). Material có texture thật được tạo trong useMemo rồi component Suspense gắn map vào (không remount mesh): tải qua `api.polyhaven.com/files/<id>`, nén bằng `npx @gltf-transform/cli@4 optimize in.gltf out.glb --compress false --texture-compress webp --texture-size 512 --simplify true --simplify-ratio 0.25`; texture `cwebp`. Model lấy mesh đầu tiên làm instancedMesh (áp matrixWorld vào geometry), chuẩn hoá chiều cao theo bounding box. Tổng ~880KB, chỉ tải khi vào phòng (Suspense).
- **Mở bản dev từ điện thoại (LAN)**: Next 16 chặn tài nguyên dev từ hostname lạ → trang kẹt ở màn chờ (JS không chạy). `next.config.ts` có `allowedDevOrigins: ['192.168.*.*', '10.*.*.*']` (chỉ ảnh hưởng dev). Đổi config phải khởi động lại `npm run dev`.
- **Mực loang phủ hồng cả màn điện thoại**: dải màu nước trong shader Loader đo theo CHIỀU CAO màn hình → màn dọc hẹp bị phủ kín. Giờ: lòng vết trong suốt NGAY sau dải mép hẹp (uniform `lag` ~0.07 dọc / 0.11 ngang, không còn lớp màu vương), canvas mực loang chạy ở NỬA độ phân giải (fbm nhiều lớp full-res làm iPhone tụt khung → khung hồng đứng lâu), màn dọc loang nhanh hơn 20%. Sửa shader thì so thử ở khung dọc 390×844.
- **Màn chờ lộ nền xám hồng**: nếu báo sceneReady chỉ sau 2 khung hình từ onCreated thì điện thoại mở màn chờ khi asset còn đang tải / shader đang biên dịch (canvas trong suốt → thấy nền #sky). Giờ SceneWarmup chờ asset + compileAsync. Thêm asset mới cho cảnh cây → thêm URL vào SCENE_TEXTURES/ROCK_MODELS để màn chờ đợi nó.
- **Lá cây (leaves.webp)**: atlas lá Poly Haven KHÔNG dùng thẳng được (dính mẩu cuống/viền xám vì để dán lên model của nó) → lấy ảnh lá ĐƠN + ảnh alpha riêng (`leaves_alpha`, vì diff là JPG không có alpha) rồi ghép bằng `sharp` thành chùm lá trên cành (`scripts/leafcard.cjs`: xoay lá so le dọc cành SVG; khung lá BOXES lấy từ vùng liền của alpha). Muốn đổi kiểu lá: ghép lại atlas 1024×512 (2 ô).
- **Ánh sáng cảnh cây**: ban ngày (nắng/mây/mưa) mặt trời không thấp hơn 14° và `daylight` ≥ 0.6 (chiều muộn không tối sầm); đêm giữ tối, nhờ TreeLantern rọi gốc cây. Thêm đèn điểm mới thì cân nhắc: mỗi pointLight cộng chi phí cho MỌI material lit trong cảnh.
- **Auto-approve do SERVER quyết định, KHÔNG tin client**: client chỉ đính `Authorization: Bearer <ID token>`; `/api/wishes` `verifyIdToken` rồi mới đặt `status:'approved'`. Token sai/hết hạn → tự rớt về `pending`. Đừng để client gửi thẳng `status` (sẽ bị giả mạo). Client vẫn KHÔNG bao giờ ghi Firestore trực tiếp (`firestore.rules` `write:false`).
- **`/dieu-uoc` + cây cần composite index**: phân trang số ở server BẮT BUỘC `orderBy('createdAt')` + `where('status')` [+ `where('theme')`] → 2 composite index trong `firestore.indexes.json`. Tạo bằng `firebase deploy --only firestore:indexes` HOẶC bấm link Console mà Firestore tự gợi ý ở lần query đầu (báo lỗi `FAILED_PRECONDITION`). Thiếu index → `/api/wishes/list` lỗi.
- **`offset()` của Firestore tính phí cả doc bị skip**: phân trang `/api/wishes/list` dùng `offset((page-1)*PAGE_SIZE)`; trang càng sâu càng tốn đọc. Chấp nhận ở quy mô này; nếu dữ liệu lớn hẳn, đổi sang cursor `startAfter`.
- **`/dieu-uoc` dùng `useSearchParams` → phải bọc `<Suspense>`** (Next App Router yêu cầu) — đã bọc trong `app/dieu-uoc/page.tsx`. Trang này KHÔNG mount Canvas (giống `/ky-nang`) để nhẹ pin. `WishesView.tsx` được thêm vào danh sách tắt `set-state-in-effect` trong `eslint.config.mjs` (đặt `loading` đồng bộ khi đổi `page`/`theme` — pattern fetch giống `app/admin/page.tsx`).
- **Bình luận/báo cáo/số thứ tự KHÔNG cần index mới**: `no ==` (đơn), `status == + keywords array-contains` (index merging), ngày = range trên `createdAt` dùng lại index (status[,theme],createdAt), báo cáo admin chỉ `orderBy createdAt` rồi lọc `resolved` trong bộ nhớ, resolve dùng 2 điều kiện `==`. Giữ như vậy khi sửa — thêm `orderBy` khác field sẽ đòi composite index.
- **`set-state-in-effect`**: gọi một hàm `load()` (useCallback có setState) trong `useEffect` cũng bị chặn → `WishThread`/`ReportsPanel` fetch thẳng trong effect, setState chỉ trong `.then`, tải lại bằng state `nonce`.
- **App GIỜ CÓ dùng Firebase Auth**: phải thêm Authorized domains trong Firebase Console (localhost + domain Vercel) nếu không `signInWithPopup` báo `auth/unauthorized-domain`. (Ghi chú cũ "không dùng Auth" đã hết hiệu lực.)

- **Google OAuth verification**: consent screen khai home page = `/gioi-thieu` (KHÔNG dùng `/`: trang chủ là Canvas 3D + loader, HTML chứa chữ "Đăng nhập… Google" của Composer → bot Google kết luận "home page behind login" + "không nêu mục đích"). App name trên consent screen phải khớp đúng "Cây Ước Nguyện". Link Giới thiệu · Bảo mật · Điều khoản · Liên hệ nằm ở cuối menu dock `NavDock` (`.nav-legal`, luôn có trong DOM, chỉ hiện khi mở menu) — KHÔNG để trên màn hình chính; Composer vẫn có link Điều khoản & Bảo mật cạnh nút đăng nhập.

- **Trang nội dung KHÔNG Canvas dùng `PageShell` + `app/pages.css`** (trời đèn trời theo giờ VN, vé cuống|thân). Màu qua biến `--pg-*` trên `.pg`; đêm (`<html data-sky="night">`) đổi cả bộ biến. Mọi `var(--pg-*)` trong `.wt-*` có fallback màu (trước dùng chung với thẻ đọc trên cây, đã gỡ).
- **Không dùng emoji làm icon/trang trí** (thiết kế theo skill Impeccable, chống "AI slop"): dùng `components/ui/Icon.tsx`. Không chuỗi "A · B · C", không chữ IN HOA giãn chữ. Định hướng thiết kế ở `PRODUCT.md` + `.impeccable/`.
- **`<html data-sky>` đặt bởi script inline** (`SKY_INIT_SCRIPT` trong `<head>`, `suppressHydrationWarning` trên `<html>`) để trời đúng mốc ngay khung hình đầu, không nháy.

- **Trang chi tiết là ISR → nhớ `revalidateWishPage(no)`** mỗi khi đổi `status`/`skin`/`progress` của một điều ước (đã gắn ở mọi route ghi hiện có). Quên → trang/ảnh OG cũ tới 5 phút (bị gỡ vẫn hiện). Facebook/Zalo còn cache ảnh riêng phía họ: muốn làm mới dùng Facebook Sharing Debugger.
- **`.pg a { color: inherit }`** đè màu link trong trang nội dung → link/nút đặt trên nền skin phải dùng selector `.wd a.wd-…` (đủ độ cụ thể).

- **Agent / AI**: nội dung cho agent nằm ở `lib/agentContent.ts` (llms.txt, llms-full.txt, Markdown từng trang). Thêm/đổi tính năng hoặc trang công khai → cập nhật `PAGES`/`FEATURES`/`WHEN` ở đó + `pageMarkdown`. `proxy.ts` chỉ khớp request có `Accept: text/markdown` (matcher `has` header) để không chạy cho người dùng thường — đừng bỏ điều kiện này. `/about` `/contact` `/privacy` `/terms` redirect 308 sang trang tiếng Việt (next.config) vì agent hay dò các đường này.
- **`/dieu-uoc` dùng `useSearchParams` → bản production render client**: HTML tĩnh chỉ có fallback của Suspense, nên fallback là danh sách dựng sẵn ở server (đừng đặt lại `fallback={null}`). Ở `next dev` WishesView vẫn SSR nên không thấy khác biệt.
- **Thứ bậc tiêu đề trang chủ**: brand là H1, Composer dùng H2 (trước là H3 → audit báo nhảy cấp).

- **Đường GHI mới phải dùng `viewerFromRequest(req, true)`** (strict) để tôn trọng việc admin khoá tài khoản; quên `true` thì người bị khoá vẫn ghi được tới khi token hết hạn (~1 giờ).
- **Icon nhiều màu**: `Icon` chỉ là nét 1 màu (currentColor) cho giao diện; icon cần màu riêng (cảm xúc) vẽ ở `ReactionIcon` với gradient — id gradient phải duy nhất (`useId`) vì cùng icon lặp nhiều lần trên 1 trang.

- **Hành trình KHÔNG cần index mới**: Bảng Ước Thành query `where('progress','==','achieved')` (đơn trường) rồi lọc `status==approved` trong bộ nhớ (≤600 doc đọc mỗi lần dựng ISR); đếm tờ vàng dùng 2 điều kiện `==` (index merging). Lỗi đếm achieved không làm hỏng số tờ trên cây (catch riêng). Khi số ước đã thành > ~600 thì thêm composite (progress, achievedAt) và query thẳng.
- **Cây của tôi — chi phí đọc**: mở 1 trang cây = 1 doc cây + ≤200 thành viên + ≤120 ước + ≤120 doc tim (getAll) → cây đông người tốn đọc mỗi lần xem. Muốn giảm: phân trang ước, hoặc chép tên/ảnh thành viên vào doc cây. Chỉ mục: `memberUids array-contains`, `ownerUid ==`, `toUid ==`, `toEmail ==`, `orderBy createdAt` trên subcollection — đều đơn trường, KHÔNG cần composite index.
- **Mời bằng email KHÔNG gửi thư** (chưa có dịch vụ email): lời mời chỉ hiện khi người đó đăng nhập Google bằng đúng email ấy (hoặc chuông nếu email đã có tài khoản). API không cho biết email đã có tài khoản hay chưa (tránh dò email). Muốn gửi thư thật → thêm dịch vụ email (Marketplace) ở `groves/[id]/invites`.
- **Cây 3D trong Cây của tôi là Canvas THỨ HAI** (trang PageShell không có cảnh chính): không bóng, dpr ≤1.5 mobile, `powerPreference: low-power`, dừng vẽ khi khuất (IntersectionObserver + visibilitychange). Nó tự đặt `paperUniforms.uTime` vì DecorPapers (nơi thường cập nhật) không mount ở đây. Lần đầu mở tải thêm chunk three/R3F (dynamic import, ssr:false).
- **Cây kín không lộ qua metadata**: `/cay-cua-toi/[id]` không đưa tên cây vào `<title>`/OG; robots chặn `/cay-cua-toi`. Đừng thêm generateMetadata đọc tên cây.
- **Tờ vàng trên cây không phải là ước đã thành cụ thể**: cây không biết tờ nào là ước nào (chỉ có số đếm) → tô vàng `achieved` tờ rải đều theo thứ tự; khi số tờ đổi, vị trí tờ vàng có thể nhảy. Cố ý (giữ nguyên tắc "cây không tải nội dung ước").
- **Riêng tư = `status:'private'`** (không phải field riêng): nhờ vậy rules client (`status=='approved'`), cây realtime, `/dieu-uoc`, tìm kiếm, sitemap, stats, llms tự loại ước riêng tư, KHÔNG cần migrate dữ liệu. Nơi nào cho đọc/bình luận/thả cảm xúc theo id dùng `isLiveStatus` (approved|private). Admin "Duyệt" ước có `flaggedFrom/status` private thì GIỮ private (admin không công khai hộ chủ). Link riêng chỉ mở khi đúng `status==='private'` → ước chờ duyệt/bị gỡ/bị báo cáo tạm ẩn có key cũng 404. Ẩn danh không chọn được riêng tư (server bỏ qua `visibility` khi không có uid).
- **Đổi tên/ảnh**: tên + ảnh được CHÉP vào doc lúc gửi (wishes.author, comments.author/photo) → `/api/me/profile` cập nhật lại (≤500 ước + ≤500 bình luận). Bình luận dùng `collectionGroup('comments').where('uid')` → cần field override trong `firestore.indexes.json` (`firebase deploy --only firestore:indexes`); thiếu index chỉ log cảnh báo, bình luận cũ giữ tên cũ. Client PHẢI `refreshAuthUser()` (reload + getIdToken(true)) sau khi đổi, không thì token cũ còn tên cũ ≤1 giờ.
- **Ảnh đại diện**: nén ở CẢ hai đầu — client thu ≤512px (đỡ mạng, dưới 4,5 MB body Vercel), server `sharp` nén lại WebP 256px (không tin file client, bỏ EXIF/GPS) → ~10–20 KB/ảnh. Mỗi lần đổi là file mới (URL mới, cache immutable 1 năm), file cũ bị xoá. `sharp` khai báo thẳng trong dependencies (trước chỉ là phụ thuộc của next).

- **Ảnh lưu ở Vercel Blob, KHÔNG Firebase Storage**: project Firebase ở gói Spark, Storage cần Blaze → upload hỏng. `lib/imageServer` dùng Blob khi có `BLOB_READ_WRITE_TOKEN` (store `wish-tree-images`, vùng sin1, public). **`vercel blob create-store --yes` GHI ĐÈ `.env.local`** (chỉ còn biến dev kéo về) — sao lưu trước; biến Secret trên Vercel kéo về chỉ là `[SENSITIVE]`, đừng chép vào `.env.local` (Admin SDK sẽ lỗi parse private key).
- **Ảnh điều ước**: chỉ người đăng nhập (ẩn danh bị 401 nếu gửi kèm ảnh) → ước có ảnh được ĐĂNG NGAY như mọi ước đăng nhập, kiểm soát bằng báo cáo (3 báo cáo tự ẩn) + admin thấy ảnh thumbnail. Server giới hạn ≤10 ảnh/giờ/uid (`wish-img:<uid>`); `storage.rules` chặn mọi đọc/ghi trực tiếp từ client. Client thu ≤1600px (`shrinkImage`), server nén lại WebP ≤1280px q72 (~100–250 KB). Gửi multipart thì client KHÔNG tự đặt Content-Type (trình duyệt thêm boundary). Admin gỡ/bỏ điều ước KHÔNG xoá file ảnh trên Blob (không còn chỗ nào trỏ tới). Ảnh cũ trước 12/2026 nằm ở Firebase Storage (URL firebasestorage) — project ở gói Spark nên có thể không tải được nữa. Điều ước mẫu #9 "Xuân Phong" (SEED_WISHES, ảnh `public/samples/xuan-phong-lam-viec.webp`: ảnh chụp CC0 từ Wikimedia Commons, không người) minh hoạ ước có ảnh + skin + khung; lên Firestore thật bằng `npm run seed:mau`.

- **Số đếm toàn trang lưu sẵn (`meta/counters`)**: MỌI đường đổi `status`/`progress` của `wishes` hoặc `status` của `forumPosts` PHẢI ghi kèm `writeStats(t|batch, db, wishDelta(before, after) | postDelta(before, after))` trong cùng transaction/batch (đang có: POST wishes/forum, admin/wishes, admin/reports, reports, admin/users hide-wishes, funny-collections, me/wishes, forum/[id] DELETE, admin/forum, forum/reports). Quên thì số lệch tới lần đếm lại (24h). Script seed ghi thẳng nên cũng chờ đếm lại (hoặc xoá `statsAt`). Đếm lại KHÔNG chạy trong transaction (transaction aggregation khoá mọi doc khớp).

- **Tên class CSS dùng chung toàn cục** (globals.css + pages.css cùng nạp ở mọi trang): trước khi đặt tiền tố mới, `grep` cả hai file. Đã từng đặt khung tờ ước là `.wf` → trùng bộ lọc `.wf` của `/dieu-uoc` (`.wf svg {width:100%}` làm kính lúp phóng to cả màn hình) → đổi sang `wfr`.

- **Skin/khung ngoài trang chi tiết**: thẻ đọc (`.card.has-skin`) + vé (`.tk-skin`) dùng chung biến `--wd-*` (`skinVars` ở `lib/wishSkins`; `--wd-deep` = điểm nhấn đậm cho chữ nhỏ). Ước chưa chọn skin giữ kiểu vàng lấp lánh. Luật vé dùng `:root .pg .tk.tk-skin` để thắng luật vàng bản đêm. Vé dùng `Sparkles compact` (bỏ sao đè cuống, không drop-shadow).
- **Thẻ đọc cuộn trong chữ**: `.card` là cột flex `max-height: 100dvh-48px`, chỉ `.text` co + cuộn (mép mờ `fade-top/bottom` đo bằng ResizeObserver), ảnh kẹp `30dvh`; thanh cuộn mảnh màu `--sb` (điểm nhấn skin/màu chủ đề). Mở bình luận thì cả thẻ cuộn như cũ.
- **Trạng thái chờ API = skeleton, KHÔNG dòng chữ "Đang tải…"** (`components/ui/Skeleton`): khung xương dựng lại đúng class thật (`.wl .tk`, `.wt-list`, `.gv-grid`, `.bq-list`) để chiều cao gần khớp → dữ liệu về không đẩy trang. Lần đầu mới hiện skeleton; đổi trang/bộ lọc thì GIỮ danh sách cũ + class `.is-stale` (mờ, chặn bấm) chứ không xoá list (trước đây list sập rồi bật lại → giật + nhảy cuộn). Skeleton hiện trễ 120ms (API nhanh thì không loé), ánh lướt tắt khi reduced-motion. Độ dài vạch cố định theo chỉ số (không `Math.random`) để SSR/hydrate khớp. Khối chỉ-hiện-khi-có-dữ-liệu (vd `BadgeQuests`) phải có skeleton giữ chỗ + trả `null` khi lỗi, đừng `null` lúc đang tải.

## 8b. Nhật ký lỗi đã sửa (ghi NGAY sau mỗi lần sửa)

Quy ước: mỗi khi sửa xong một lỗi cảnh/đồ hoạ, ghi 1 dòng vào đây để phiên sau không lặp lại.

- **Đá rơi vào đỉnh cạnh gốc cây** ("đá nằm trên cây"): trước đặt đá từ `r=11`, nhưng rìa đỉnh phẳng `rEdgeAt` tới ~11.3 → đá lọt vào mặt phẳng cạnh cây. Sửa: đá đặt từ **r≥16** (ngoài hẳn rìa, trên sườn) — nay **r≥22** để ngoài cả quỹ đạo camera. → `Ground.tsx` rocks.
- **Cành như "que đũa", thẳng & nhọn ở ngọn**: ban đầu twig là trụ thẳng, rồi ống cong 1 nhánh vẫn thẳng/nhọn. Sửa: `lib/branch.ts` đổi sang **hệ cành khô PHÂN NHÁNH đệ quy, uốn gnarled** (CatmullRom), Foliage dùng 3 hệ/TIP. → `lib/branch.ts`, `Foliage.tsx`.
- **Tảng đá hình quá đơn giản / bị hở lỗ**: bản gộp 3 cục icosahedron để hở khe. Sửa: `makeRock` = **1 icosphere kín + nhiễu liên tục nhiều tần + kéo lệch trục** (watertight, không hở), nâng `detail=2`. → `lib/rock.ts`.
- **Cảnh nhảy mỗi lần load**: scatter dùng `Math.random` → đổi sang `mulberry32(seed)` cố định cho toàn bộ cảnh tĩnh. → Meadow/Scenery/Foliage/Ground + `makeRock(seed)`/`makeBranch({rng})`.
- **Thông/đá lơ lửng trên không**: đặt vật bằng `terrainHeight(x,z)` trong khi lưới Ground bị `rotateX(-π/2)` làm **lật trục z** → cao độ thực là `terrainHeight(x,-z)`. Đỉnh phẳng (h≈0) không lộ, ra sườn dốc thì lệch nhiều. Sửa: thêm **`groundHeight(x,z)=terrainHeight(x,-z)`**, mọi chỗ đặt thông/đá/nhà đổi sang dùng nó. → `lib/terrain.ts`, `Scenery.tsx`, `Ground.tsx`.
- **Cành trên cao biến mất sạch**: `makeBranch` dùng `computeFrenetFrames` → **NaN** ở khúc cong → bounding sphere NaN → cả mesh cành bị frustum-cull. Sửa: thay bằng khung **parallel-transport** (không NaN) + chặn pháp tuyến 0 khi merge + `computeBoundingSphere()`. → `lib/branch.ts`.
- **Cỏ/lau/hoa lơ lửng trên sườn**: Meadow rải cỏ `r≤8`, lau `r≤8`, hoa `r≤7.8` ở `y=0` cố định; bán kính vượt rìa đỉnh phẳng (`rEdge` ~6.7) nên ở góc rìa hẹp cỏ treo lơ lửng trên không phía trên sườn dốc. Sửa: thêm **hệ bám đất** `terrainNormal`/`slopeQuaternion` vào `lib/terrain.ts`; Meadow bake `groundHeight(x,z)` vào Y + nghiêng `slopeQuaternion` (blend 0.5–0.6) trong `useLayoutEffect`; hoa vàng (Points) bake Y. Gò đất (Ground) + bàn thư pháp (CalligraphyDesk) cũng đổi sang `groundHeight` cho thống nhất. → `lib/terrain.ts`, `Meadow.tsx`, `Ground.tsx`, `CalligraphyDesk.tsx`.
- **Một số cây VẪN lơ lửng (sau khi đã groundHeight=terrainHeight(x,-z))**: lưới Ground chỉ lấy mẫu `terrainHeight` tại đỉnh lưới (cách ~3.23) rồi **nội suy TAM GIÁC**, còn sống núi `sin(ang*17)` dao động nhanh hơn 1 ô → `terrainHeight` chính xác KHÁC mặt lưới (lệch tới ~2.1). Sửa: `groundHeight` đổi sang **nội suy đúng kiểu chia tam giác của PlaneGeometry** (đường chéo fx=fy, sample 4 đỉnh ô) → khớp mặt lưới **lệch 0.0000** (verify bằng raycast trên lưới thật). Hằng số `GROUND_SIZE/GROUND_SEG` chia sẻ `terrain.ts`↔`Ground.tsx`. → `lib/terrain.ts`, `Ground.tsx`.
- **Bấm tờ giấy đỏ KHÔNG đọc được ước nguyện**: click gắn trực tiếp vào mặt giấy (`PlaneGeometry` 0.2×0.28) xoay `yaw` ngẫu nhiên → ở góc nghiêng cạnh, mục tiêu raycast gần như bằng 0 nên bấm trượt liên tục. Sửa: thêm **InstancedMesh hộp va chạm vô hình** (`hitRef`, `BoxGeometry` 0.34×0.5×0.22, `opacity:0 depthWrite:false`, KHÔNG `visible={false}`) đặt cùng ma trận với tờ giấy mỗi frame, chuyển `onClick` (+ con trỏ pointer) sang hộp này. → `WishPapers.tsx`.
- **Bấm tờ giấy VẪN không đọc được → còn "nhảy sang trang khác" (mở phòng/bàn)**: hộp va chạm `hitRef` cập nhật `instanceMatrix` mỗi frame (tờ giấy đung đưa) nhưng `THREE.InstancedMesh` chỉ tính `boundingSphere` **1 lần (lazy)**; nếu lần tính rơi vào frame 0 (ma trận còn identity) → cầu kẹt ở **gốc toạ độ** (r≈0.58) thay vì bao 9 tờ (tâm y≈2.9, r≈3.9). `InstancedMesh.raycast` kiểm tra `ray.intersectsSphere(boundingSphere)` TRƯỚC → cầu sai → **loại tia sớm → KHÔNG tờ nào nhận click**; click xuyên qua → trúng `Monastery`(→`setRoomOpen`) hoặc `CalligraphyDesk`(→`setComposerOpen`) phía sau → cảnh đổi như "sang trang". Verify bằng Playwright: `intersectsBeforeRecompute:0` → sau `computeBoundingSphere()` → `1`. Sửa: trong `useFrame` đặt `hit.boundingSphere = null` mỗi frame (ép raycast tính lại từ ma trận hiện tại, chỉ chạy lúc bấm — rẻ) + `frustumCulled={false}` cho hộp + nới hộp lên `0.46×0.64×0.34` (tờ giấy ở xa chỉ ~8–18px, đung đưa + camera tự xoay nên dễ trượt). Playwright sau sửa: **9/9 tờ mở đúng thẻ ước**. → `WishPapers.tsx`.

## 9. Lệnh & deploy

```bash
npm run dev     # http://localhost:3000 (LAN để test mobile cùng wifi)
npm run build   # bản production (Turbopack)
npm run lint    # eslint
npm run seed    # seed điều ước mẫu vào Firestore (cần FIREBASE_* trong .env.local)
```
- Repo: github.com/dken19/wish-tree (SSH). **Push `master` → Vercel auto-deploy** (production); PR → preview.
- CI: `.github/workflows/ci.yml` chạy lint + build (không cần secret — build có fallback).
