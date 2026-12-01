import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Ảnh xem trước khi share (Facebook/Zalo/Twitter/Google AI). 1200×630.
// Nền là ảnh chụp THẬT cảnh 3D (public/og/home-scene.jpg, chụp lại khi cảnh đổi).
// Bố cục ĐỐI XỨNG giữa: nhiều nơi (Google AI, Messenger…) cắt ô vuông ở giữa
// (x 285–915) → cây + tên phải nằm trong vùng đó.
export const alt =
  "Cây Ước Nguyện — viết điều ước, treo lên cây 3D, thả vào gió Hà Nội";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const [semibold, scene] = await Promise.all([
    readFile(join(process.cwd(), "app/_fonts/BeVietnamPro-SemiBold.ttf")),
    readFile(join(process.cwd(), "public/og/home-scene.jpg")),
  ]);
  const sceneSrc = `data:image/jpeg;base64,${scene.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          fontFamily: "Be Vietnam Pro",
        }}
      >
        <img src={sceneSrc} width={1200} height={630} alt="" style={{ position: "absolute", top: 0, left: 0 }} />

        {/* Tối dần ở đáy để chữ trắng đọc được */}
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            width: "100%",
            height: 260,
            display: "flex",
            backgroundImage:
              "linear-gradient(180deg, rgba(20,28,16,0) 0%, rgba(20,28,16,0.55) 55%, rgba(20,28,16,0.8) 100%)",
          }}
        />

        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 40,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              fontSize: 70,
              fontWeight: 600,
              lineHeight: 1.05,
              color: "#fff8ec",
              textShadow: "0 4px 18px rgba(0,0,0,0.45)",
              display: "flex",
            }}
          >
            Cây Ước Nguyện
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: 3,
              color: "#f6d9a8",
              textShadow: "0 2px 10px rgba(0,0,0,0.5)",
              display: "flex",
            }}
          >
            cayuocnguyen.io.vn
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Be Vietnam Pro", data: semibold, style: "normal", weight: 600 }],
    }
  );
}
