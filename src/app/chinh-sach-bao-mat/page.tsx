import type { Metadata } from "next";
import { SiteInfoPage } from "@/components/site-pages/site-info-page";
import { siteBusiness, siteConfig } from "@/lib/site-config";
import { metadataForSiteRoute } from "@/lib/site-page-metadata";

export const metadata: Metadata = metadataForSiteRoute("/chinh-sach-bao-mat");

export default function PrivacyPolicyPage() {
  return (
    <SiteInfoPage
      path="/chinh-sach-bao-mat"
      title="Chính sách bảo mật"
      intro="Cách chúng tôi thu thập, sử dụng và bảo vệ thông tin bạn gửi khi đăng ký tư vấn, lắp đặt."
      sections={[
        {
          heading: "Đơn vị tiếp nhận thông tin",
          content: (
            <p>
              {siteBusiness.legalName}, địa chỉ: {siteBusiness.address}, vận
              hành website ViettelWiFii.vn. {siteBusiness.disclosure}
            </p>
          ),
        },
        {
          heading: "Thông tin thu thập",
          content: (
            <ul>
              <li>
                Thông tin bạn điền: họ tên, số điện thoại, địa chỉ cần lắp đặt
                và ghi chú (nếu có).
              </li>
              <li>Trang hoặc gói cước bạn quan tâm khi gửi biểu mẫu.</li>
              <li>
                Nguồn truy cập từ quảng cáo và dữ liệu kỹ thuật dùng để chống
                gửi trùng, gửi rác.
              </li>
            </ul>
          ),
        },
        {
          heading: "Mục đích sử dụng",
          content: (
            <p>
              Thông tin được dùng để gọi lại tư vấn, xác nhận nhu cầu, hỗ trợ
              đăng ký lắp đặt và đo hiệu quả quảng cáo. Chúng tôi không bán
              thông tin của bạn.
            </p>
          ),
        },
        {
          heading: "Lưu trữ và chia sẻ",
          content: (
            <ul>
              <li>
                Yêu cầu được lưu trên dịch vụ cơ sở dữ liệu Supabase và báo cho
                nhân viên tư vấn qua Telegram.
              </li>
              <li>
                Khi bạn đồng ý lắp đặt, thông tin cần thiết được chuyển cho nhà
                mạng để thực hiện.
              </li>
              <li>
                Website dùng Google Ads để đo chuyển đổi. Khi bạn gửi biểu mẫu,
                số điện thoại được mã hóa một chiều (SHA-256) trên trình duyệt
                trước khi gửi cho Google.
              </li>
            </ul>
          ),
        },
        {
          heading: "Quyền của bạn",
          content: (
            <p>
              Bạn có thể yêu cầu xem, sửa hoặc xóa thông tin đã gửi, hoặc ngừng
              nhận cuộc gọi tư vấn, qua email{" "}
              <a href={`mailto:${siteBusiness.email}`}>{siteBusiness.email}</a>
              {siteConfig.phoneNumber && (
                <>
                  {" "}
                  hoặc số{" "}
                  <a href={siteConfig.phoneHref}>{siteConfig.phoneNumber}</a>
                </>
              )}
              .
            </p>
          ),
        },
        {
          heading: "Lưu ý an toàn",
          content: (
            <p>
              Không gửi số tài khoản, mật khẩu, mã OTP hoặc giấy tờ tùy thân qua
              biểu mẫu trên website.
            </p>
          ),
        },
      ]}
    />
  );
}
