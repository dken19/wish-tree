import type { MetadataRoute } from "next";

const BASE_URL = "https://cayuocnguyen.io.vn";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Khu vực không cần Google index
      disallow: ["/admin", "/api/", "/tai-khoan", "/dieu-uoc/rieng/", "/tam-su/viet", "/cay-cua-toi"],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
    host: BASE_URL,
  };
}
