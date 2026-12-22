import { isValidElement, type ReactNode } from "react";
import { getPublicationOrigin, serializeJsonLd } from "@/features/seo/page-seo";
import {
  broadbandPlans,
  cameraPlans,
  comboPlans,
  internetFaqs,
  meshPlans,
  televisionPlans,
  ultraSpeedPlans,
} from "./internet-data";

/** Plain text of an authored FAQ answer, which is written as JSX. */
function nodeText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeText(node.props.children);
  }
  return "";
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

/** Regional (non HN/HCM) monthly prices, which apply in Đà Nẵng and Hội An. */
const plans = [
  ...broadbandPlans,
  ...meshPlans,
  ...ultraSpeedPlans,
  ...comboPlans,
  ...televisionPlans,
  ...cameraPlans,
];

const areaServed = [
  { "@type": "City", name: "Đà Nẵng" },
  { "@type": "City", name: "Hội An" },
];

/** Service + FAQ structured data for /internet; mirrors visible plan and FAQ data. */
export function InternetJsonLd() {
  const origin = getPublicationOrigin();
  if (!origin) return null;
  const url = new URL("/internet", origin).href;

  const service = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: "Lắp mạng Internet, WiFi cáp quang Viettel tại Đà Nẵng",
    serviceType: "Lắp đặt Internet cáp quang",
    description:
      "Đăng ký lắp mạng internet, WiFi cáp quang Viettel tại Đà Nẵng, Hội An với các gói từ 195.000đ/tháng.",
    url,
    areaServed,
    provider: { "@id": new URL("/#organization", origin).href },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Gói cước Internet Viettel",
      itemListElement: plans.map((plan) => ({
        "@type": "Offer",
        name: `Gói ${plan.code.replace(/_/g, " ")}`,
        url,
        areaServed,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: Number(plan.monthlyPrice.replace(/\./g, "")),
          priceCurrency: "VND",
          unitText: "tháng",
        },
      })),
    },
  };

  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    mainEntity: internetFaqs.map((item) => ({
      "@type": "Question",
      name: clean(item.question),
      acceptedAnswer: { "@type": "Answer", text: clean(nodeText(item.answer)) },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd([service, faq]) }}
    />
  );
}
