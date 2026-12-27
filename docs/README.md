# Mục lục tài liệu

## Đang dùng, luôn phải đúng với mã

Thấy sai thì sửa ngay. Đổi mã thì sửa kèm, theo bảng trong [CONTRIBUTING.md](../CONTRIBUTING.md#đổi-gì-thì-sửa-kèm-tài-liệu-nào).

| Tài liệu | Trả lời câu hỏi |
|---|---|
| [../README.md](../README.md) | Dự án là gì, chạy lần đầu thế nào |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Làm việc chung thế nào, điều gì không được phá |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Các phần nối với nhau thế nào, vì sao làm vậy |
| [APP.md](APP.md) | Mã app tổ chức ra sao, thêm màn mới thế nào |
| [APP_MAP.md](APP_MAP.md) | Có những màn nào, nút nào, Vy làm được gì; nhật ký đổi giao diện |
| [API.md](API.md) | Máy chủ có đường dẫn nào, bộ não của Vy, thêm lệnh mới |
| [DATABASE.md](DATABASE.md) | Bảng, quyền, hàm, việc tự chạy |
| [DATABASE_COT.md](DATABASE_COT.md) | Từng cột, ràng buộc, chính sách của mọi bảng (tạo tự động) |
| [SERVERS.md](SERVERS.md) | Dùng dịch vụ nào, biến môi trường, xem lỗi ở đâu |
| [RELEASE.md](RELEASE.md) | Phát hành bản Android |
| [FEATURES.md](FEATURES.md) | Tính năng nào xong, chưa xong, chưa thử |
| [KIEM_THU_MAY_THAT.md](KIEM_THU_MAY_THAT.md) | Danh sách thử trên điện thoại thật |
| [BAO_MAT_ADMIN.md](BAO_MAT_ADMIN.md) | Trang quản trị và khoá API |
| [GOOGLE_SIGNIN.md](GOOGLE_SIGNIN.md) | Cấu hình đăng nhập Google |
| [API_CANH_BAO_DEMO.md](API_CANH_BAO_DEMO.md) | Nối camera với app |
| [COSTS.md](COSTS.md), [CREDITS.md](CREDITS.md) | Chi phí khi chạy thật; nguồn ảnh |

Cho đợt thử nghiệm: [HUONG_DAN_TESTER.pdf](HUONG_DAN_TESTER.pdf), [GOOGLE_FORM_KHAO_SAT.md](GOOGLE_FORM_KHAO_SAT.md).

## Thiết kế và kế hoạch cũ (`thiet_ke/`)

Ghi lại **vì sao** làm như vậy. Phần lớn đã làm xong, dòng "trạng thái: chưa code" ở đầu tệp là lúc viết. Đọc để hiểu bối cảnh; khi khác với mã thì **mã đúng**.

| Tài liệu | Nội dung |
|---|---|
| [VOICE_AGENT.md](thiet_ke/VOICE_AGENT.md) | Thiết kế gốc của Vy |
| [VOICE_LATENCY.md](thiet_ke/VOICE_LATENCY.md) | Đo tốc độ Vy, 17/11/2026 |
| [PREMIUM_LIVE_DESIGN.md](thiet_ke/PREMIUM_LIVE_DESIGN.md) | Vy Live và các gói |
| [KE_HOACH_VY_TONG_THE.md](thiet_ke/KE_HOACH_VY_TONG_THE.md) | Vy hiểu nhiều việc hơn |
| [KE_HOACH_VY_GIAI_TRI.md](thiet_ke/KE_HOACH_VY_GIAI_TRI.md) | Nhạc, video bằng giọng nói |
| [KE_HOACH_TOI_GIAN_THAO_TAC.md](thiet_ke/KE_HOACH_TOI_GIAN_THAO_TAC.md) | Giảm số lần chạm |
| [FAMILY_CARE_PLAN.md](thiet_ke/FAMILY_CARE_PLAN.md) | Gia đình, thuốc, SOS |
| [UI_REFRESH_PLAN.md](thiet_ke/UI_REFRESH_PLAN.md), [UI_FLOW_AUDIT.md](thiet_ke/UI_FLOW_AUDIT.md), [UI_FIX_PLAN.md](thiet_ke/UI_FIX_PLAN.md) | Làm mới giao diện, rà lỗi luồng |

Vài chú thích trong mã nhắc tới `VY_LIVE_SAN_PHAM_KE_HOACH.md`, `KE_HOACH_CAMERA.md`, `KE_HOACH_HUYET_AP_CHUAN_AHA.md`: đó là tài liệu nội bộ, không có trong kho công khai. Cần thì hỏi người phụ trách.
