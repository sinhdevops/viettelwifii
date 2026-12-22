import { siteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content-schema";

/** /internet owns its metadata here; visible sections are authored in internet-collection.tsx. */
export const internetPageContent: PageContent = {
  status: "ready",
  kind: "collection",
  title: "Lắp Mạng Internet, WiFi Viettel Đà Nẵng – Từ 195.000đ/tháng",
  description:
    "Đăng ký lắp mạng internet, WiFi cáp quang Viettel tại Đà Nẵng, Hội An: gói từ 195.000đ/tháng, tốc độ 300Mbps–1Gbps, tặng modem WiFi 6. Đăng ký online.",
  heading: "Trải nghiệm Internet không giới hạn Từ 195.000đ/tháng",
  sections: [],
  source: {
    url: siteConfig.url("/internet"),
    capturedAt: "2026-10-27T11:26:12.084Z",
    evidencePaths: ["work/web-clone-benchmark/raw/html/0171.html"],
    verifiedFields: ["title", "description", "heading", "path"],
    unverifiedFields: ["tsx-content", "interaction-parity", "visual-parity"],
    notes: [
      "Original HTML SHA256: 6e847c84a8e86cff66ff8869f562f46e2d2b0fe5abfb1b3fe888a8feb85ebe77",
    ],
  },
};
