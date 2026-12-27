# Ứng dụng Flutter (`app/`)

Cập nhật: 27/12/2026, bản 1.0.60 (build 61). Khoảng 40.000 dòng Dart. Đang phát hành trên Android; mã iOS, web, desktop có sẵn khung nhưng chưa dùng thật.

Bản đồ từng màn hình, từng hành động: [APP_MAP.md](APP_MAP.md). Tài liệu này nói về cấu trúc mã.

## Chạy

```bash
cd app
flutter pub get
flutter run --dart-define-from-file=env.json
```

`env.json` có 5 giá trị: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `API_BASE_URL`, `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`. Đọc ở `core/config/env.dart`, đóng cứng vào app lúc build.

Đăng nhập Google trên máy của bạn cần thêm mã SHA-1 của máy vào Google Cloud: [GOOGLE_SIGNIN.md](GOOGLE_SIGNIN.md). Không cần thì dùng email.

## Công nghệ chính

| Việc | Gói |
|---|---|
| Trạng thái | `flutter_riverpod` 3, viết tay, không sinh mã |
| Điều hướng | `go_router` |
| Dữ liệu | `supabase_flutter`, `http` (gọi `api/`), `shared_preferences` |
| Giọng nói | `record` (thu), `flutter_tts` (đọc), `just_audio`, `flutter_webrtc` (Vy Live) |
| Ảnh | `camera`, `image_picker`, `google_mlkit_text_recognition`, `flutter_image_compress` |
| Thông báo | `firebase_messaging`, `flutter_local_notifications` |
| Khác | `youtube_player_iframe`, `geolocator`, `ota_update` |

## Cấu trúc thư mục

```
lib/
├─ main.dart, app.dart        khởi động, khung app
├─ core/                      dùng chung, không biết về tính năng
│  ├─ router/                 đường dẫn, chuyển hướng, safePop
│  ├─ theme/                  màu, chữ, khoảng cách
│  ├─ analytics/, diagnostics/  ghi sự kiện, ghi lỗi
│  └─ voice_focus.dart        một lúc một giọng nói
├─ shared/                    thành phần giao diện dùng lại, hình Vy (blob), cách xưng hô
└─ features/<tên>/
   ├─ domain/                 mô hình và luật thuần, không phụ thuộc Flutter → dễ test
   ├─ data/                   gọi Supabase, API, thiết bị
   └─ presentation/           màn hình, widget, provider
```

Tính năng nhỏ có thể gộp lớp. Quy tắc: màn hình không gọi Supabase trực tiếp khi tính năng đã có repository; luật tính toán để ở `domain` cho test được.

## Các tính năng

| Thư mục | Việc | Tệp nên đọc trước |
|---|---|---|
| `auth` | Đăng nhập, đăng ký, chọn vai trò | `supabase_auth_repository.dart` |
| `home` | Trang chủ, thanh điều hướng | `main_shell.dart`, `elder_home_screen.dart` |
| `bp` | Đo huyết áp, biểu đồ, nhắc đo | `measure_controller.dart`, `bp_protocol.dart` |
| `ocr` | Đọc số từ ảnh | `api_ocr_engine.dart`, `ocr_parser.dart` |
| `health` | Hồ sơ sức khoẻ, nguy cơ, đọc lời khuyên | `health_repository.dart`, `risk_view.dart` |
| `meds` | Lịch thuốc, quét đơn, báo thức | `meds_models.dart`, `med_alarm_service.dart` |
| `family` | Liên kết, màn của người thân, cảnh báo | `family_home_screen.dart`, `alerts_feed.dart` |
| `safety` | SOS, thẻ y tế, cảnh báo thử, nhịp tim thử | `safety_repository.dart`, `sos_screen.dart` |
| `chat`, `community` | Tin nhắn, tìm người | `supabase_chat_repository.dart` |
| `voice` | Vy | Mục riêng bên dưới |
| `entertainment` | Nhạc, video, trí nhớ nghe | `entertainment_providers.dart`, `player_screen.dart` |
| `reminders` | Nhắc việc đặt bằng giọng, lưu trên máy, tối đa 20 việc | `user_reminders.dart` |
| `push` | Nhận thông báo, bấm thì mở đúng màn | `push_service.dart` |
| `plan` | Gói Vy Live | `plan_screen.dart` |
| `profile` | Hồ sơ, cài đặt | `profile_screen.dart` |
| `camera` | Màn camera trình diễn | `camera_screen.dart` |
| `update` | Tự cập nhật | `update_gate.dart` |

## Điều hướng

- Đường dẫn khai báo ở `core/router/routes.dart`, không viết chuỗi rải rác.
- `app_router.dart` chuyển hướng theo thứ tự: chưa đăng nhập → đăng nhập; thiếu username → hoàn tất hồ sơ; chưa chọn vai trò → chọn vai trò; người cao tuổi chưa có hồ sơ sức khoẻ → điền hồ sơ (bấm "Để sau" được).
- Vai trò quyết định thanh dưới. Người cao tuổi: Trang chủ, Tin nhắn, Sức khoẻ, Hồ sơ. Người thân: Gia đình, Cảnh báo, Tin nhắn, Tôi.
- Nút Quay lại dùng `safePop(context)`, **không** dùng `context.pop()`: Vy mở màn bằng `go` nên có thể không còn gì để lùi và người dùng bị kẹt.

## Vy trong app (`features/voice/`)

```
Nút Vy → VyCore (core/vy_core.dart) → Vy Live   (live/live_lab_controller.dart)
                                    ↘ Vy thường (presentation/voice_controller.dart)
                                              │ POST /api/voice/turn
                                              ▼
                              VoiceActions.execute() (data/voice_actions.dart)
```

| Phần | Việc |
|---|---|
| `VyCore` | Một điểm vào, một trạng thái cho giao diện. Thử Live trước, không được thì Vy thường. Im lặng 30 giây thì hỏi, thêm 10 giây thì đóng |
| `VoiceActions` | **Chỗ duy nhất** thực thi lệnh, cho cả hai chế độ |
| `ControlRegistry` | Màn hình đăng ký nút (`VyControl`) và danh sách (`VyList`) để Vy thấy và bấm được |
| `VyCard` | Thẻ kết quả: huyết áp, thuốc, tin nhắn, gọi, SOS, gửi tin |
| `proactive_host.dart`, `vy_reminders.dart` | Vy tự lên tiếng: nhắc thuốc, tin mới, gợi ý nghe nhạc |

**Mức xác nhận của nút** (`VyLevel`), khớp với máy chủ:

| Mức | Nghĩa | Ví dụ |
|---|---|---|
| 0 `auto` | Làm ngay | Mở màn |
| 1 `readBack` | Làm rồi đọc lại | Đánh dấu đã uống thuốc |
| 2 `confirm` | Hỏi trước | Việc khó hoàn tác |
| 3 `selfOnly` | Người dùng phải tự bấm, Vy không bao giờ bấm | Nút SOS, đăng xuất, đổi vai trò |

Gửi tin và gọi điện hiện thẻ đếm ngược có nút Huỷ; đóng Vy trước khi hết giờ thì không gửi, không gọi.

## Làm một màn mới

1. Thêm đường dẫn vào `routes.dart`, khai báo trong `app_router.dart`.
2. Dùng thành phần có sẵn trong `shared/widgets` và màu, cỡ chữ từ `core/theme`. Không gõ mã màu trực tiếp.
3. Nút to, có `Semantics`. Thử với cỡ chữ lớn: tài khoản người cao tuổi hiển thị ít nhất 1,2 lần.
4. Đăng ký nút cho Vy.
5. Nút Quay lại dùng `safePop`.
6. Viết test, ghi vào [APP_MAP.md](APP_MAP.md).

Cách xưng hô (bác, ông, bà, cô, chú...) lấy từ cài đặt của người dùng, đừng viết cứng "bác" trong câu Vy nói.

## Phần Android viết bằng Kotlin

`android/app/src/main/kotlin/com/viegrand/vg_svthm/`

| Tệp | Việc |
|---|---|
| `MainActivity.kt` | Kênh thông báo; kênh `vg.call` (gọi thẳng, lọc chỉ còn chữ số) và `vg.alert` (còi, màn hình khoá) |
| `AlertReceiver.kt` | Bắt thông báo cảnh báo thử ngay cả khi app đóng |
| `AlertSirenService.kt` | Còi chạy nền |

Tên gói `com.viegrand.vg_svthm` là cố ý giữ, xem [README](../README.md#vì-sao-còn-chữ-vg_svthm-ở-vài-chỗ).

## Dữ liệu nằm trên máy

Nhắc việc, trí nhớ nghe nhạc, cỡ chữ, cài đặt Vy, lịch báo thức lưu bằng `shared_preferences`, không lên máy chủ. Nhắc việc chưa tách theo tài khoản, đây là lỗi đã biết.

## Test

```bash
flutter test                       # tất cả, 639 test
flutter test test/bp_test.dart     # một tệp
```

Test ghi đè provider bằng bản giả, không gọi mạng. Có test giữ sự khớp nhau giữa app và máy chủ (danh sách từ khẩn cấp ở `live_hybrid_test.dart`, hợp đồng màn hình ở `api/_tests/ui_contract.test.ts`), nên đổi một bên thường phải đổi bên kia.
