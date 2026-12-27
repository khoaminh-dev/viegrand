# Dịch vụ và biến môi trường

Cập nhật: 27/12/2026. Không có máy chủ tự quản lý (không VM, không Docker).

## Đang dùng

| Dịch vụ | Vai trò | Gói | Cần để ý |
|---|---|---|---|
| **Supabase** | Đăng nhập, dữ liệu, realtime, tệp, gửi thông báo | Free | Tự tạm dừng khi lâu không dùng; không sao lưu tự động |
| **Vercel** | `api/` và trang `/admin`. Dự án tên `vg_svthm` | Hobby | Chỉ cho phi thương mại; tối đa 12 hàm, 30 giây |
| **Groq** | Hiểu câu nói, chép giọng, đọc ảnh | Free, nhiều khoá | Giới hạn tốc độ theo khoá |
| **DeepSeek** | Dự phòng khi Groq lỗi | Trả theo dùng | Hết số dư thì mất dự phòng |
| **ElevenLabs** | Chép giọng dự phòng; giọng đọc (app đang tắt, dùng giọng máy) | Free, nhiều khoá | Hết ký tự theo tháng |
| **OpenAI** | Vy Live | Trả theo dùng | Tốn nhất; đặt trần chi tiêu, có công tắc tắt |
| **YouTube Data API** | Tìm video | Free | Hạn mức theo ngày |
| **Firebase (FCM)** | Chuyển thông báo tới máy | Free | |
| **GitHub** | Mã nguồn, CI, nơi tải APK | Free | Kho phải công khai thì app mới tải được bản mới |

Trang giới thiệu `viegrand.vercel.app` là dự án khác, không nằm trong kho này.

Chạy ngay trên điện thoại: nhận chữ ML Kit, giọng đọc, báo thức thuốc, nhắc việc.

## Triển khai

- Gộp vào `main` → Vercel tự triển khai `api/` và `public/`. Thư mục gốc của dự án Vercel là gốc kho, cấu hình ở `vercel.json`.
- Edge Function `push`: triển khai riêng, `supabase functions deploy push --no-verify-jwt`. Hàm tự kiểm tra bằng `PUSH_SECRET`.
- Migration: chạy tay sau khi được đồng ý, xem [DATABASE.md](DATABASE.md).
- App: [RELEASE.md](RELEASE.md).

## Biến môi trường trên Vercel

Mẫu đầy đủ: [`.env.example`](../.env.example). Đổi biến xong phải triển khai lại mới có tác dụng.

| Biến | Bắt buộc | Để làm gì |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Có | Kiểm tra đăng nhập |
| `SUPABASE_SERVICE_ROLE_KEY` | Có | Máy chủ đọc ghi dữ liệu |
| `GROQ_KEYS` | Có | Nhiều khoá cách nhau dấu phẩy |
| `KEY_ENCRYPTION_SECRET` | Có | Mã hoá khoá lưu trong cơ sở dữ liệu. Mất là phải nhập lại mọi khoá |
| `ADMIN_PASS` | Có | Mật khẩu trang quản trị |
| `ALERT_API_KEY` | Khi dùng camera | Trống thì tính năng cảnh báo tắt hẳn |
| `YOUTUBE_API_KEY` | Khi dùng giải trí | |
| `DEEPSEEK_API_KEY` | Nên có | Dự phòng cho Vy |
| `ADMIN_USER`, `ADMIN_SESSION_SECRET`, `CRON_SECRET` | Nên có | Siết bảo mật |
| Còn lại | Không | Chọn mô hình, hạn mức; mã có sẵn giá trị mặc định |

Khoá ElevenLabs và OpenAI đang quản lý ở `/admin`, không phải biến môi trường.

Biến của Edge Function `push`, đặt ở Supabase: `FCM_SERVICE_ACCOUNT_B64`, `PUSH_SECRET` (phải trùng giá trị trong Vault).

## Khi có sự cố

| Triệu chứng | Xem ở đâu |
|---|---|
| Vy báo lỗi hoặc chậm | `/admin` → thống kê giọng nói, trạng thái khoá; nhật ký Vercel |
| Không ai vào được app | Supabase có bị tạm dừng không |
| Không có thông báo đẩy | Nhật ký hàm `push`; bảng `device_tokens` có máy đó không |
| App lỗi trên máy người dùng | `select created_at, props from events where name = 'app_error' order by created_at desc` |
| Trang quản trị không cho sửa khoá | `ADMIN_PASS` quá ngắn, hoặc phiên đăng nhập đã quá 15 phút |

## Khi nào phải trả tiền

Vercel Pro khi dùng thương mại; Supabase Pro khi cần chạy liên tục và có sao lưu. Xem [COSTS.md](COSTS.md).
