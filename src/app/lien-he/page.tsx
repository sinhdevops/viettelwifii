import type { Metadata } from "next";
import Link from "next/link";
import { SiteInfoPage } from "@/components/site-pages/site-info-page";
import { metadataForSiteRoute } from "@/lib/site-page-metadata";
import { siteBusiness, siteConfig } from "@/lib/site-config";

export const metadata: Metadata = metadataForSiteRoute("/lien-he");

const topics = [
  "Tư vấn gói cước di động và Internet",
  "Kiểm tra điều kiện lắp đặt theo khu vực",
  "Hướng dẫn đăng ký, gia hạn và hủy gói",
] as const;

export default function ContactPage() {
  return (
    <SiteInfoPage
      path="/lien-he"
      title="Liên hệ"
      intro="Liên hệ để được tư vấn gói cước và đăng ký lắp đặt Internet, WiFi Viettel tại nhà."
      secondaryHref="/internet"
      secondaryLabel="Xem Internet"
      sections={[
        {
          heading: "Điện thoại tư vấn",
          content: siteConfig.phoneNumber ? (
            <>
              <p>
                Gọi <a href={siteConfig.phoneHref}>{siteConfig.phoneNumber}</a>{" "}
                để được tư vấn trực tiếp về gói cước và lắp đặt.
              </p>
              <ul>
                {topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>Chưa cấu hình số điện thoại liên hệ.</p>
          ),
        },
        {
          heading: "Thông tin công ty",
          content: (
            <ul>
              <li>
                Tên công ty: <strong>{siteBusiness.legalName}</strong>
              </li>
              <li>Địa chỉ: {siteBusiness.address}</li>
              {siteConfig.phoneNumber && (
                <li>
                  Điện thoại:{" "}
                  <a href={siteConfig.phoneHref}>{siteConfig.phoneNumber}</a>
                </li>
              )}
              <li>
                Email:{" "}
                <a href={`mailto:${siteBusiness.email}`}>
                  {siteBusiness.email}
                </a>
              </li>
              <li>Người quản lý website: Lê Văn Sinh</li>
            </ul>
          ),
        },
        {
          heading: "Quan hệ với Viettel",
          content: (
            <p>
              ViettelWiFii.vn do {siteBusiness.legalName} vận hành để tư vấn và
              nhận đăng ký lắp đặt dịch vụ Viettel. Đây không phải website chính
              thức của Viettel. Tên và nhãn hiệu Viettel thuộc về chủ sở hữu,
              được nhắc đến để mô tả dịch vụ.
            </p>
          ),
        },
        {
          heading: "Trước khi gửi thông tin",
          content: (
            <p>
              Chỉ gửi họ tên, số điện thoại và địa chỉ lắp đặt khi thực sự có
              nhu cầu. Không gửi số tài khoản, mật khẩu, mã OTP hoặc giấy tờ tùy
              thân qua bất kỳ kênh liên hệ nào. Xem thêm{" "}
              <Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link> và{" "}
              <Link href="/dieu-khoan">Điều khoản sử dụng</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
