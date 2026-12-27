# Phát hành bản cập nhật cho người test (Android)

Cập nhật: 27/12/2026. Bản mới nhất: `1.0.60+61`, đã phát hành. Trên Supabase, `app_versions`: `android` = build 61, `android_preview` = build 47.

App tự hỏi bảng `app_versions` lúc mở. Có bản mới thì hiện hộp thoại, bấm "Cập nhật" sẽ tải APK và mở trình cài của Android.

## Mỗi lần phát hành
1. Tăng số sau dấu `+` trong `app/pubspec.yaml` (vd `1.0.1+2`). Số này là versionCode, phải luôn tăng.
2. Chạy script (build arm64 để APK nhỏ, khoảng 92 MB; máy ảo x86 không cài được bản này):
   ```bash
   scripts/release_android.sh "Thêm gửi ảnh trong chat"
   ```
   Script build, đưa APK lên **GitHub Releases** của repo (công khai, tải không cần đăng nhập, file tới 2 GB) và in sẵn câu SQL.
3. Chạy câu SQL đó trong Supabase SQL editor. Từ lúc này người test mở app sẽ thấy hộp thoại cập nhật.
   - `min_supported_build`: bản thấp hơn số này bị **chặn** cho đến khi cập nhật (dùng khi backend đổi không tương thích). Giữ bằng 1 nếu chỉ muốn nhắc nhẹ.

## Lưu ý
- Mọi bản phải ký bằng cùng một khoá: `app/android/app/upload-keystore.jks` + `app/android/key.properties` (không commit). **Sao lưu 2 file này**, mất là người test phải gỡ app cài lại.
- Người test lần đầu cần bật "Cho phép cài ứng dụng từ nguồn này" cho Viegrand.
- APK nằm trên GitHub Releases vì Supabase Storage gói miễn phí giới hạn 50 MB mỗi file. Bucket `app-releases` vẫn còn nhưng không dùng.
- Repo phải là **công khai** thì app mới tải được APK. Nếu chuyển repo sang riêng tư, đổi nơi đặt APK.

## Kênh bản thử (migration 0034)
- Bảng `app_versions` có thêm dòng `platform = 'android_preview'`. Chỉ tài khoản nằm trong `preview_testers` mới thấy dòng này; mọi người khác chỉ thấy dòng `android`.
- Dùng khi muốn cho một nhóm nhỏ thử bản mới trước. Script `release_android.sh` hiện chỉ in câu SQL cho `platform = 'android'`; muốn đẩy bản thử thì tự đổi `where platform = 'android_preview'` trong câu SQL đó.

## Trước khi phát hành
- Mã đã gộp vào `main`, CI xanh. Đừng phát hành từ nhánh riêng, bản sau dễ mất mã.
- Có migration mới thì chạy migration trước, triển khai máy chủ, rồi mới nâng `latest_build`.
- Cài thử APK **đè lên bản cũ** trên một điện thoại thật.
- Nhớ: câu SQL cập nhật `app_versions` gửi thông báo tới **mọi máy** ngay lập tức.

## Khi bản mới bị lỗi
Android không cho cài lùi. Sửa lỗi rồi phát hành bản có số build cao hơn. Muốn ngừng mời cập nhật trong lúc chờ thì trả `latest_build`, `latest_name`, `apk_url`, `apk_sha256` về bản trước.

## Tên cũ trong liên kết
Các bản đến b61 nằm ở `github.com/khoaminh-dev/vg_svthm/releases/...`. GitHub tự chuyển hướng sang `viegrand` nên vẫn tải được, **miễn là không ai tạo kho mới tên `vg_svthm`** trong cùng tài khoản.
