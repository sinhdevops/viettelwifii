/** Public configuration shared by server components and browser code. */
export function parseSiteOrigin(value: string | undefined): string {
  if (!value?.trim()) throw new Error("NEXT_PUBLIC_SITE_URL is required");
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute http(s) origin");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be an http(s) origin without path or credentials",
    );
  }
  return url.origin;
}

/**
 * Formats a Vietnamese number for the site: the familiar 0-prefixed form for
 * visitors ("0325 610 016") and E.164 for tel: links ("+84325610016"), which
 * matches the +84 call asset in Google Ads. Numbers that are not 9-digit VN
 * subscribers are returned unchanged.
 */
export function formatSitePhone(raw: string): {
  display: string;
  e164: string;
} {
  const digits = raw.replace(/\D/g, "");
  const national = digits.startsWith("84")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : "";
  if (!/^[1-9]\d{8}$/.test(national))
    return { display: raw, e164: raw.replace(/[^+\d]/g, "") };
  return {
    display: `0${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`,
    e164: `+84${national}`,
  };
}

/**
 * The business behind the site. The name and address match the verified Google
 * Ads payments profile; keep them identical so policy reviews can match them.
 */
export const siteBusiness = {
  legalName: "CÔNG TY TNHH MTV SƠN TRÀ PHÁT",
  address: "Thôn Dương Sơn, Xã Hoà Tiến, Đà Nẵng",
  email: "letradn93@gmail.com",
  /** Relationship with the carrier, shown wherever the business is named. */
  disclosure:
    "Website tư vấn và nhận đăng ký lắp đặt dịch vụ Viettel, không phải website chính thức của Viettel.",
} as const;

export const siteConfig = {
  /** Hotline as shown to visitors, e.g. "0325 610 016". */
  get phoneNumber(): string {
    const raw = process.env.NEXT_PUBLIC_PHONE_NUMBER?.trim() || "";
    return raw ? formatSitePhone(raw).display : "";
  },
  /** Dial link in E.164, e.g. "tel:+84325610016". */
  get phoneHref(): string {
    const raw = process.env.NEXT_PUBLIC_PHONE_NUMBER?.trim() || "";
    return `tel:${formatSitePhone(raw).e164}`;
  },
  get origin(): string {
    // Keep this direct access so Next can inline NEXT_PUBLIC_ in browser bundles.
    return parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  },
  get hostname(): string {
    return new URL(this.origin).hostname;
  },
  url(path = "/"): string {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
      throw new Error("Site URL requires a local absolute path");
    const origin = this.origin;
    const url = new URL(path, origin);
    if (url.origin !== origin)
      throw new Error("Site URL must stay on the configured origin");
    return url.href;
  },
};
