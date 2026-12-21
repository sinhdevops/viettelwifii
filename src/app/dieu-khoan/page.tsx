import type { Metadata } from "next";
import Link from "next/link";
import { SiteInfoPage } from "@/components/site-pages/site-info-page";
import { siteBusiness } from "@/lib/site-config";
import { metadataForSiteRoute } from "@/lib/site-page-metadata";

export const metadata: Metadata = metadataForSiteRoute("/dieu-khoan");

export default function TermsPage() {
  return (
    <SiteInfoPage
      path="/dieu-khoan"
      title="Điều khoản sử dụng"
      intro="Điều khoản áp dụng khi bạn xem thông tin và gửi yêu cầu tư vấn trên ViettelWiFii.vn."
      sections={[
        {
          heading: "Phạm vi thông tin",
          content: (
            <p>
              Nội dung gói cước và dịch vụ có thể thay đổi theo chính sách của
              nhà mạng. Hãy xác minh giá, điều kiện, thời hạn và cú pháp đăng ký
              tại kênh chính thức trước khi thực hiện.
            </p>
          ),
        },
        {
          heading: "Quan hệ với nhà mạng",
          content: (
            <p>
              ViettelWiFii.vn không phải website chính thức của Viettel. Việc
              nhắc đến nhãn hiệu hoặc dịch vụ của nhà mạng nhằm nhận diện nội
              dung. Trang này không thay thế hợp đồng, điều khoản dịch vụ hoặc
              kênh hỗ trợ chính thức của nhà mạng.
            </p>
          ),
        },
        {
          heading: "Yêu cầu tư vấn qua biểu mẫu",
          content: (
            <p>
              Khi bạn gửi biểu mẫu, chúng tôi gọi lại để tư vấn và xác nhận nhu
              cầu lắp đặt. Việc gửi biểu mẫu không đồng nghĩa với việc một hợp
              đồng dịch vụ đã được ký kết. Không gửi mật khẩu, mã OTP hoặc giấy
              tờ tùy thân qua biểu mẫu.
            </p>
          ),
        },
        {
          heading: "Thông tin người quản lý và liên hệ",
          content: (
            <p>
              Đơn vị vận hành: {siteBusiness.legalName}. Địa chỉ:{" "}
              {siteBusiness.address}. Email: {siteBusiness.email}. Xem thêm
              trang{" "}
              <Link className="underline underline-offset-4" href="/lien-he">
                Liên hệ
              </Link>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
