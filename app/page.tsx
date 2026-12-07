import HomeClient from "@/components/HomeClient";
import { preloadSiteStats } from "@/lib/siteStats";

export default function Home() {
  // số tờ trên cây + số bài ở menu: tải song song với JS (1 request /api/stats, 1 read Firestore)
  preloadSiteStats();
  return <HomeClient />;
}
