/** Vòng xoay "đang lưu" nhỏ, theo màu chữ (currentColor) — đặt trong nút đang gửi. CSS: .spin (globals.css). */
export default function Spinner({ size = 16 }: { size?: number }) {
  return <span className="spin" style={{ width: size, height: size }} aria-hidden="true" />
}
