import { z } from "zod";

const approvedPathShape = z
  .string()
  .max(300)
  .refine(
    (path) =>
      path === "/" ||
      /^\/[a-zA-Z0-9_.~%-]+(?:\/[a-zA-Z0-9_.~%-]+)*$/.test(path),
    "Đường dẫn không hợp lệ",
  );

export const leadSchema = z
  .object({
    name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(80),
    phone: z
      .string()
      .trim()
      .regex(/^\+?\d[0-9 .()-]{7,18}\d$/, "Số điện thoại không hợp lệ")
      .refine((phone) => {
        const count = phone.replace(/\D/g, "").length;
        return count >= 9 && count <= 15;
      }, "Số điện thoại không hợp lệ"),
    note: z.string().trim().max(500).optional().default(""),
    // Structured installation address (Internet collection). Stored in its own
    // columns instead of being concatenated into `note`.
    installation: z
      .object({
        city: z.string().trim().min(1).max(80),
        wardCode: z
          .string()
          .trim()
          .regex(/^\d{1,10}$/, "Phường/xã không hợp lệ"),
        wardName: z.string().trim().min(1).max(120),
        address: z
          .string()
          .trim()
          .min(1, "Vui lòng nhập đầy đủ địa chỉ lắp đặt.")
          .max(300),
        region: z.string().trim().max(40).optional(),
        displayedPrice: z.string().trim().max(80).optional(),
      })
      .optional(),
    // The approved full product route is the identity; the display code is not unique.
    itemId: approvedPathShape.refine(
      (path) => path !== "/",
      "Sản phẩm không hợp lệ",
    ),
    itemTitle: z.string().trim().min(1).max(150),
    pagePath: approvedPathShape,
    attribution: z.record(z.string(), z.string().max(200)).default({}),
    // Only the Internet collection omits the consent control; never infer acceptance.
    privacyConsent: z.boolean().default(false),
    privacyPolicyVersion: z
      .string()
      .trim()
      .min(1, "Phiên bản Chính sách bảo mật không hợp lệ")
      .max(64)
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
        "Phiên bản Chính sách bảo mật không hợp lệ",
      ),
    company: z.string().max(100).default(""), // honeypot
    // Quick hero form on /internet: phone + plan only, address taken on the call.
    quickLead: z.boolean().optional(),
  })
  .refine(
    (lead) => lead.pagePath === "/internet" || lead.privacyConsent === true,
    {
      message: "Vui lòng xác nhận đồng ý với Chính sách bảo mật",
      path: ["privacyConsent"],
    },
  )
  .refine(
    (lead) =>
      lead.pagePath !== "/internet" ||
      lead.installation !== undefined ||
      lead.quickLead === true,
    {
      message: "Vui lòng nhập đầy đủ địa chỉ lắp đặt.",
      path: ["installation"],
    },
  );
/** itemId for an Internet installation request where no plan was chosen yet. */
export const INTERNET_GENERAL_ITEM_ID = "/internet";
export const INTERNET_GENERAL_NOTE = "Chưa chọn gói, cần tư vấn gói phù hợp.";
/** Placeholder name for the quick form, which only asks for a phone number. */
export const QUICK_LEAD_NAME = "Khách form nhanh";

export type LeadPayload = z.input<typeof leadSchema>;
export type ValidatedLead = z.output<typeof leadSchema>;

/** Human-readable installation summary (legacy `note` fallback and Telegram). */
export function formatInstallation(
  installation: ValidatedLead["installation"],
): string {
  if (!installation) return "";
  return `Địa chỉ lắp đặt: ${installation.address}, ${installation.wardName}, ${installation.city}. Khu vực: ${installation.region || "—"}. Giá hiển thị: ${installation.displayedPrice || "—"}.`;
}
