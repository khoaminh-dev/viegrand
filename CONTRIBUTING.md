# Cách làm việc chung

## Quy trình một thay đổi

1. Lấy mã mới nhất: `git switch main && git pull`.
2. Tạo nhánh từ `main`: `feat/...` (tính năng), `fix/...` (sửa lỗi), `docs/...`, `chore/...`.
3. Sửa, viết test, chạy kiểm tra ở mục dưới.
4. Mở pull request vào `main`. Mô tả: đổi gì, vì sao, đã thử thế nào, còn gì **chưa** thử.
5. CI xanh và có người khác xem rồi mới gộp. Gộp xong xoá nhánh.

**Gộp vào `main` là đưa máy chủ lên thật**: Vercel tự triển khai `api/` và `public/admin/`. App Android thì không, phải phát hành riêng ([docs/RELEASE.md](docs/RELEASE.md)).

Thông điệp commit: `feat(bp): ...`, `fix(voice): ...`, `docs: ...`, `chore: ...`. Phần trong ngoặc là tên tính năng.

Mỗi pull request làm một việc. Hai người tránh sửa cùng lúc các tệp lớn dễ xung đột: `api/_lib/voice/dm.ts`, `voice_actions.dart`, `measure_screen.dart`, `profile_screen.dart`.

## Kiểm tra trước khi đẩy

```bash
cd app && flutter analyze --no-fatal-infos && flutter test
cd api && npx tsc --noEmit && npm test
```

- `flutter analyze` còn khoảng 90 gợi ý mức "info" có từ trước; chỉ cần không có lỗi và cảnh báo.
- Test mới của máy chủ phải **thêm tên tệp vào `scripts.test` trong `api/package.json`**, nếu không CI không chạy nó.
- Thay đổi chạm vào camera, giọng nói, báo thức, thông báo đẩy, cuộc gọi: test tự động không đủ, phải thử trên điện thoại thật theo [docs/KIEM_THU_MAY_THAT.md](docs/KIEM_THU_MAY_THAT.md). Chưa thử thì ghi rõ "chưa thử máy thật".

## Đổi gì thì sửa kèm tài liệu nào

Sửa trong **cùng** pull request.

| Thay đổi | Phải làm kèm |
|---|---|
| Màn hình, nút, luồng thao tác | [docs/APP_MAP.md](docs/APP_MAP.md): Vy điều khiển app dựa trên bản đồ này. Nút mới cần `Semantics` và, nếu Vy bấm được, đăng ký `VyControl` |
| Trạng thái một tính năng | [docs/FEATURES.md](docs/FEATURES.md) |
| Đường dẫn API, trường gửi/nhận, giới hạn | [docs/API.md](docs/API.md) |
| Bảng, cột, hàm, quyền | Migration mới + [docs/DATABASE.md](docs/DATABASE.md); chạy `python scripts/make_db_doc.py` để cập nhật bảng tra cột |
| Biến môi trường | `.env.example` + [docs/SERVERS.md](docs/SERVERS.md) |
| Cách phát hành | [docs/RELEASE.md](docs/RELEASE.md) |

## Cơ sở dữ liệu

- Mỗi thay đổi là **một tệp mới** trong `supabase/migrations/`, số kế tiếp (`0041_...sql`). Không sửa tệp đã chạy.
- Viết để chạy lại không hỏng: `create table if not exists`, `drop policy if exists`...
- Bảng mới phải bật RLS và có chính sách; hàm `security definer` phải `revoke ... from public, anon` rồi mới cấp quyền.
- **Chạy lên cơ sở dữ liệu thật phải được người phụ trách đồng ý.** Chạy migration trước, triển khai máy chủ và app sau, vì bản app cũ vẫn đang được dùng: chỉ thêm cột cho phép null, đừng xoá hay đổi tên cột đang dùng.

## Khoá và bí mật

- Không commit: `.env*`, `app/env.json`, `google-services.json`, `key.properties`, `*.jks`, `client_secret_*.json`, `roi_monitor/.alert_key`, `config.json` của chương trình camera.
- App chỉ được giữ khoá công khai của Supabase (publishable). Khoá `service_role` và khoá các hãng AI **chỉ** nằm trên máy chủ.
- Lỡ đẩy khoá lên: báo ngay và **thu hồi khoá**. Xoá commit không đủ, vì kho công khai.
- Không dán khoá vào chat, ảnh chụp, mô tả pull request.
- Không đưa số đo, tên, số điện thoại, email người dùng thật vào test hay tài liệu.

## Nguyên tắc sản phẩm không được phá

Đây là app cho người cao tuổi và có dữ liệu sức khoẻ. Các điều sau đã chốt, muốn đổi phải bàn trước:

1. Vy **không chẩn đoán, không nói liều thuốc**, không bảo uống hay bỏ thuốc.
2. Câu nói về sức khoẻ lấy từ khuôn cố định và số liệu thật, không để mô hình ngôn ngữ tự viết.
3. SOS, nhắc thuốc, đo huyết áp, liên lạc gia đình luôn miễn phí.
4. Việc có hậu quả (gửi tin, gọi, báo SOS, ghi số đo) phải có bước xác nhận hoặc đếm ngược có nút Huỷ.
5. Người thân chỉ xem được phần dữ liệu mà người cao tuổi cho phép; quyền chặn ở cơ sở dữ liệu, không chỉ ẩn nút trong app.
6. Phần thử nghiệm (camera, nhịp tim qua WiFi, đo huyết áp trình diễn) phải ghi rõ là thử nghiệm, không trộn vào hồ sơ sức khoẻ.
7. Chữ to, nút to, mỗi màn ít việc.

## Báo lỗi

Mở issue trên GitHub, ghi: số bản app (Hồ sơ → cuối trang), hãng máy và đời Android, các bước làm, điều mong đợi, điều xảy ra. Che thông tin cá nhân trong ảnh chụp.
