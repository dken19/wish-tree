import type { Metadata, Viewport } from "next";
import { Playfair_Display, Be_Vietnam_Pro, Dancing_Script } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "./pages.css";
import { SKY_INIT_SCRIPT } from "@/lib/skyPhase";
import { CONTACT_EMAIL } from "@/components/ui/LegalPage";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

// Font thư pháp/viết tay, hỗ trợ đầy đủ dấu tiếng Việt
const calli = Dancing_Script({
  variable: "--font-calli",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-bvp",
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

const SITE_URL = "https://cayuocnguyen.io.vn";
const SITE_TITLE = "Cây Ước Nguyện";
// Tiêu đề trang chủ giàu từ khoá (vẫn dùng SITE_TITLE cho thương hiệu/template)
const HOME_TITLE = "Cây Ước Nguyện — viết & thả điều ước online trên cây 3D";
const SITE_DESC =
  "Viết điều ước và thả lên cây ước nguyện 3D — hiệu ứng gió và thời tiết Hà Nội. Gửi điều ước đầu năm, xem điều ước của mọi người và tâm sự ở Gốc Cây Tâm Sự.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: `%s · ${SITE_TITLE}`,
  },
  description: SITE_DESC,
  applicationName: SITE_TITLE,
  keywords: [
    "cây ước nguyện",
    "cây điều ước",
    "viết điều ước",
    "viết điều ước online",
    "thả điều ước",
    "gửi điều ước",
    "treo điều ước lên cây",
    "điều ước đầu năm",
    "điều ước năm mới",
    "ước nguyện",
    "wish tree",
    "cây 3D",
    "Hà Nội",
    "chim Lạc",
    "tâm sự",
    "diễn đàn tâm sự",
    "tâm sự ẩn danh",
  ],
  authors: [{ name: SITE_TITLE }],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: SITE_URL,
    siteName: SITE_TITLE,
    title: HOME_TITLE,
    description: SITE_DESC,
    // Ảnh OG sinh động lấy từ app/opengraph-image.tsx (next/og)
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: SITE_DESC,
    // Ảnh lấy từ app/twitter-image.tsx
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  // Mã xác minh Google Search Console
  verification: { google: "uZxs9FxwMWorappYiRNHoYOtDa7ZRKH0KC0VAJk3zAA" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#bcd6ef",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Structured data: WebSite + Organization (liên hệ) + WebApplication (miễn phí) -> Google & AI agent
  // biết site là gì, ai vận hành, liên hệ ở đâu. Email = email công khai ở trang Liên hệ.
  const ORG_ID = `${SITE_URL}/#org`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_TITLE,
        url: SITE_URL,
        description: SITE_DESC,
        inLanguage: "vi-VN",
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: SITE_TITLE,
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        email: CONTACT_EMAIL,
        address: { "@type": "PostalAddress", addressCountry: "VN" },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: CONTACT_EMAIL,
          url: `${SITE_URL}/lien-he`,
          availableLanguage: ["vi"],
        },
      },
      {
        "@type": "WebApplication",
        name: SITE_TITLE,
        alternateName: "Wish Tree",
        url: SITE_URL,
        description: SITE_DESC,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Web (điện thoại, máy tính)",
        inLanguage: "vi-VN",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "VND" },
        audience: { "@type": "Audience", audienceType: "Học sinh, sinh viên, người trẻ Việt Nam" },
        featureList: [
          "Viết và treo điều ước lên cây 3D",
          "Trang riêng + link chia sẻ cho mỗi điều ước",
          "Đánh dấu điều ước Đang cố gắng / Đã đạt được",
          "Diễn đàn Gốc Cây Tâm Sự: bài dài, ẩn danh, hồi âm, nhãn dán",
          "Kỹ năng sống cho học sinh",
        ],
        publisher: { "@id": ORG_ID },
      },
    ],
  };

  return (
    <html
      lang="vi"
      className={`${beVietnam.variable} ${playfair.variable} ${calli.variable}`}
      // data-sky do SKY_INIT_SCRIPT đặt trước khi hydrate (giờ Việt Nam) -> khác SSR là chủ đích
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKY_INIT_SCRIPT }} />
      </head>
      <body>
        {/* Structured data cho Google + AI crawlers */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
