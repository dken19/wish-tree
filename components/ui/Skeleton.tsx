/**
 * Khung xương (skeleton) khi chờ API — giữ đúng hình/chiều cao của nội dung thật để trang KHÔNG giật
 * (không nhảy bố cục khi dữ liệu về). Chỉ là CSS (`.sk*` trong app/pages.css): 1 lớp ánh sáng lướt
 * qua bằng background-position, tắt khi prefers-reduced-motion. Không JS, không state.
 *
 * Độ dài các vạch chữ cố định theo chỉ số (không random) → SSR/hydrate khớp nhau.
 */

const W = ["92%", "78%", "64%", "86%", "70%", "58%"];
const w = (i: number) => W[i % W.length];

/** Vạch chữ lẻ. */
export function SkLine({ width = "100%", h }: { width?: string; h?: number }) {
  return <span className="sk sk-line" style={{ width, height: h }} />;
}

/** Danh sách VÉ (cuống | thân) như /dieu-uoc, /xam-xi, /tam-su, /tai-khoan.
 *  `title` = có dòng tiêu đề đậm (bài tâm sự); `actions` = hàng nút cảm xúc + link (vé /dieu-uoc);
 *  `counter` = dòng "N điều ước" phía trên danh sách. */
export function TicketSkeleton({
  count = 4,
  title = false,
  actions = false,
  counter = false,
  label = "Đang tải…",
}: {
  count?: number;
  title?: boolean;
  actions?: boolean;
  counter?: boolean;
  label?: string;
}) {
  return (
    <>
      {counter && <span className="sk sk-line sk-count" aria-hidden="true" />}
      <ol className="wl sk-list" aria-busy="true" aria-label={label}>
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="tk sk-tk" aria-hidden="true">
            <div className="tk-stub">
              <span className="sk sk-no" />
              <span
                className="sk sk-line"
                style={{ width: "70%", height: 10 }}
              />
              <span
                className="sk sk-line"
                style={{ width: "50%", height: 10 }}
              />
            </div>
            <div className="tk-body">
              {title && (
                <span
                  className="sk sk-line sk-title"
                  style={{ width: w(i + 2) }}
                />
              )}
              <span className="sk sk-line sk-text" style={{ width: w(i) }} />
              <span
                className="sk sk-line sk-text"
                style={{ width: w(i + 3) }}
              />
              {i % 2 === 0 && (
                <span className="sk sk-line sk-text" style={{ width: "42%" }} />
              )}
              <span className="sk-meta">
                <span className="sk sk-line" style={{ width: 72 }} />
                <span className="sk sk-line" style={{ width: 44 }} />
              </span>
              {actions && (
                <>
                  <span className="sk-meta">
                    <span className="sk sk-pill" />
                    <span className="sk sk-pill" />
                    <span className="sk sk-pill" />
                  </span>
                  <span
                    className="sk sk-line"
                    style={{ width: 128, marginTop: 14 }}
                  />
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Danh sách bình luận / hồi âm (ảnh tròn + tên + 1–2 dòng). */
export function CommentSkeleton({ count = 3, className = 'wt-list' }: { count?: number; className?: string }) {
  // wt-list = bình luận điều ước dạng bong bóng (WishThread); khác (fr-list) = dòng phẳng như hồi âm
  const bubble = className === 'wt-list'
  return (
    <ul className={`${className} sk-list`} aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: count }, (_, i) =>
        bubble ? (
          <li key={i} className="wt-c" aria-hidden="true">
            <span className="sk wt-av" />
            <div className="wt-c-body sk-bubble" style={{ width: w(i + 1) }}>
              <span className="sk sk-line" style={{ width: 96, height: 11 }} />
              <span className="sk sk-line sk-text" style={{ width: '100%' }} />
              {i % 2 === 1 && <span className="sk sk-line" style={{ width: '60%' }} />}
            </div>
          </li>
        ) : (
          <li key={i} aria-hidden="true">
            <div className="wt-head">
              <span className="sk sk-avatar" />
              <span className="sk sk-line" style={{ width: 96 }} />
              <span className="sk sk-line" style={{ width: 54, height: 10 }} />
            </div>
            <span className="sk sk-line sk-text" style={{ width: w(i + 1) }} />
            {i % 2 === 1 && <span className="sk sk-line sk-text" style={{ width: '48%' }} />}
          </li>
        ),
      )}
    </ul>
  )
}

/** Lưới thẻ (Cây của tôi). */
export function CardGridSkeleton({ count = 2 }: { count?: number }) {
  return (
    <ul className="gv-grid sk-list" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} aria-hidden="true">
          <div className="gv-card sk-card">
            <span className="sk sk-ic" />
            <span className="gv-card-main">
              <span
                className="sk sk-line sk-title"
                style={{ width: w(i + 1) }}
              />
              <span className="sk sk-line" style={{ width: "80%" }} />
              <span
                className="sk sk-line"
                style={{ width: "45%", height: 10 }}
              />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Khối chung: vài vạch chữ trong 1 khung (huy hiệu, cây nhóm…). `h` = chiều cao tối thiểu để giữ chỗ. */
export function BlockSkeleton({
  lines = 3,
  h,
  className = "",
}: {
  lines?: number;
  h?: number;
  className?: string;
}) {
  return (
    <div
      className={`sk-block ${className}`}
      style={{ minHeight: h }}
      aria-busy="true"
      aria-label="Đang tải"
    >
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className="sk sk-line"
          style={{ width: i === 0 ? "38%" : w(i) }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
