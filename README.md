# Viegrand

Ứng dụng chăm sóc người cao tuổi: đo và theo dõi huyết áp, nhắc thuốc, báo SOS, trò chuyện với con cháu, giải trí, và **Vy**, trợ lý giọng nói điều khiển được cả app. Người thân có giao diện riêng để theo dõi từ xa.

Đây là kho mã duy nhất của dự án: app, máy chủ, cơ sở dữ liệu, web quản trị và chương trình camera đều ở đây.

> Kho này **công khai** (app tải bản cập nhật từ GitHub Releases). Không đưa khoá, mật khẩu, dữ liệu người dùng hay tài liệu nội bộ lên. Xem [CONTRIBUTING.md](CONTRIBUTING.md#khoá-và-bí-mật).

## Thư mục

| Thư mục | Là gì | Đọc thêm |
|---|---|---|
| `app/` | Ứng dụng Flutter (đang phát hành trên Android) | [docs/APP.md](docs/APP.md) |
| `api/` | Máy chủ, chạy trên Vercel Functions (TypeScript) | [docs/API.md](docs/API.md) |
| `supabase/` | Cơ sở dữ liệu Postgres (migration), Edge Function gửi thông báo, test quyền | [docs/DATABASE.md](docs/DATABASE.md) |
| `public/admin/` | Web quản trị, một tệp HTML | [docs/BAO_MAT_ADMIN.md](docs/BAO_MAT_ADMIN.md) |
| `roi_monitor/` | Chương trình Windows: camera + YOLO, gửi cảnh báo thử nghiệm | [roi_monitor/README.md](roi_monitor/README.md) |
| `scripts/` | Phát hành Android, xuất mô hình sức khoẻ, tạo PDF hướng dẫn | [docs/RELEASE.md](docs/RELEASE.md) |
| `docs/` | Toàn bộ tài liệu | [docs/README.md](docs/README.md) |
| `noi_bo/` | Tài liệu nội bộ, chỉ có trên máy người phụ trách, git bỏ qua | |

## Chạy lần đầu

Cần có: **Flutter 3.47.5** (đúng bản CI dùng), **JDK 17** và Android SDK, **Node 24**. Máy Windows nên bật Developer Mode để Flutter tạo được symlink.

**1. Lấy mã**

```bash
git clone https://github.com/khoaminh-dev/viegrand.git
cd viegrand
```

**2. Xin người phụ trách các tệp không có trong kho**

| Tệp | Để làm gì | Ai cần |
|---|---|---|
| `app/env.json` | Địa chỉ Supabase, địa chỉ máy chủ, Client ID Google. Mẫu: `app/env.example.json` | Ai chạy app |
| `app/android/app/google-services.json` | Firebase. Thiếu tệp này thì **không build được Android** | Ai build Android |
| `app/android/key.properties` + `app/android/app/upload-keystore.jks` | Khoá ký bản phát hành | Chỉ người phát hành |

Nhận qua kênh riêng, không gửi vào nhóm chat chung, không commit.

**3. Chạy app**

```bash
cd app
flutter pub get
flutter run --dart-define-from-file=env.json
```

Mở app thấy màn "thiếu cấu hình" nghĩa là quên `--dart-define-from-file`.

**4. Kiểm tra trước khi sửa gì**

```bash
cd app && flutter analyze --no-fatal-infos && flutter test
cd ../api && npm install && npx tsc --noEmit && npm test
```

Cả hai phần này chạy được mà không cần khoá nào.

> `app/env.json` trỏ thẳng vào **máy chủ và cơ sở dữ liệu thật** đang có người dùng. Dự án chưa có môi trường thử riêng, nên dùng tài khoản thử của mình và dọn dữ liệu thử sau khi xong.

## Người mới nên đọc theo thứ tự

1. [CONTRIBUTING.md](CONTRIBUTING.md): cách làm việc chung, 10 phút.
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): các phần nối với nhau thế nào.
3. Tài liệu của phần mình làm: [APP](docs/APP.md), [API](docs/API.md) hoặc [DATABASE](docs/DATABASE.md).
4. [docs/FEATURES.md](docs/FEATURES.md): tính năng nào xong, tính năng nào chưa thử trên máy thật.

## Vì sao còn chữ `vg_svthm` ở vài chỗ

Dự án từng tên là `vg_svthm`. Tên mới là `viegrand` ở mọi nơi, trừ ba chỗ **cố ý giữ**, đừng đổi:

| Chỗ | Nếu đổi thì sao |
|---|---|
| Mã ứng dụng Android `com.viegrand.vg_svthm` (Gradle, thư mục Kotlin) | Android coi là app khác: máy đã cài không cập nhật được nữa, đăng nhập Google và thông báo đẩy hỏng |
| Địa chỉ máy chủ `https://vgsvthm.vercel.app` | Đã đóng cứng trong các bản app và chương trình camera đã phát; bỏ địa chỉ này là các bản đó mất máy chủ |
| Tên cũ trong lịch sử git và ghi chú các bản phát hành cũ | Không cần đổi; GitHub tự chuyển hướng liên kết cũ |
