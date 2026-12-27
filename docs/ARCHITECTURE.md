# Kiến trúc

Cập nhật: 27/12/2026, app 1.0.60 (build 61), migration đến 0040.

## Bức tranh chung

```
                         ┌───────────────────────────────────────────────┐
 App Flutter (Android) ──┤ Supabase: đăng nhập, Postgres + RLS, Realtime, │
   │        ▲            │ Storage. App đọc/ghi THẲNG, quyền do RLS chặn  │
   │        │            └──────▲───────────────────────────┬─────────────┘
   │        │ FCM               │ service role              │ trigger, pg_cron
   │        │                   │ (chỉ máy chủ giữ)         ▼
   │        └───────────────────┼────────────── Edge Function `push`
   │                            │
   └──► Vercel `api/*` ─────────┘
          ├─► Groq        hiểu câu nói, chép giọng, đọc ảnh máy đo và đơn thuốc
          ├─► DeepSeek    hiểu câu nói khi Groq lỗi hoặc chậm
          ├─► ElevenLabs  chép giọng dự phòng; giọng đọc (app hiện tắt)
          ├─► OpenAI      Vy Live: nói chuyện thời gian thực
          └─► YouTube     tìm video

 roi_monitor (Windows, camera) ──► POST /api/alert/trigger ──► push cảnh báo thử nghiệm
 Web quản trị /admin           ──► /api/admin/*
```

Quy tắc chia việc:

- **App nói thẳng với Supabase** cho dữ liệu thường ngày (tin nhắn, số đo, lịch thuốc). Không có lớp máy chủ ở giữa, nên **quyền nằm ở RLS và các hàm SQL**.
- **App đi qua `api/`** khi cần khoá bí mật hoặc cần tính toán không tin app: AI, YouTube, mô hình nguy cơ.
- **Việc theo giờ và việc gửi cho người khác** (nhắc thuốc quá giờ, SOS chưa ai nhận) chạy trong Postgres bằng `pg_cron`, không phụ thuộc app có mở hay không.

## Các phần

| Phần | Thư mục | Công nghệ | Tài liệu |
|---|---|---|---|
| App | `app/` | Flutter, Riverpod, go_router | [APP.md](APP.md) |
| Máy chủ | `api/` | Vercel Functions, Node, TypeScript; không dùng thư viện ngoài lúc chạy | [API.md](API.md) |
| Cơ sở dữ liệu | `supabase/migrations/` | Postgres, RLS, pg_cron, pg_net, Vault | [DATABASE.md](DATABASE.md) |
| Thông báo đẩy | `supabase/functions/push/` | Deno, FCM HTTP v1 | mục "Thông báo đẩy" bên dưới |
| Web quản trị | `public/admin/index.html` | HTML + JS thuần, một tệp | [BAO_MAT_ADMIN.md](BAO_MAT_ADMIN.md) |
| Camera | `roi_monitor/` | Python, YOLO, đóng gói exe | [API_CANH_BAO_DEMO.md](API_CANH_BAO_DEMO.md) |

## Các luồng chính

### Một câu nói với Vy (chế độ thường)

1. App thu âm, gửi tiếng + trạng thái hội thoại + những gì đang hiện trên màn hình tới `/api/voice/turn`.
2. Máy chủ chép thành chữ (Groq Whisper, lỗi thì ElevenLabs Scribe). Nghe không rõ thì hỏi lại, không đoán.
3. `step()` trong `_lib/voice/dm.ts` quyết định. **Luật chạy trước**: khẩn cấp → nút đang có trên màn → các câu quen thuộc. Luật không hiểu mới gọi mô hình ngôn ngữ (Groq 3,5 giây, rồi DeepSeek 8 giây).
4. Mô hình chỉ trả về *ý định và thông tin thô*. Thiếu gì thì hỏi, có cần xác nhận không, gửi cho ai: đều do mã quyết định.
5. App nhận quyết định và **tự thực thi** ở một chỗ duy nhất: `voice_actions.dart`. Máy chủ không gửi tin, không gọi điện thay.
6. App đọc câu trả lời bằng giọng của điện thoại.

### Vy Live (nói chuyện thời gian thực)

App tạo kết nối WebRTC, gửi SDP qua `/api/voice/turn` (`mode: "live_start"`), máy chủ dùng khoá OpenAI mở phiên `gpt-live-1` rồi trả SDP về; tiếng nói sau đó đi thẳng app ↔ OpenAI. Ở kiểu lai (C), Live lo nghe nói còn **câu lệnh vẫn đi qua luật của Vy thường**, nên hai chế độ làm được cùng một việc. Chỉ mở cho tài khoản có gói hoặc trong danh sách thử, có công tắc tắt khẩn cấp. Không mở được thì tự chuyển sang Vy thường.

### Đo huyết áp

Chụp màn hình máy đo → `/api/ocr` (chế độ `bp`) đọc SYS/DIA/PULSE → app kiểm tra và lưu `ocr_records` + `bp_readings` → `/api/health-risk` tính nguy cơ → hiện kết quả, đọc lời khuyên. Quy trình chuẩn: nghỉ 5 phút, đo 2 lần cách 1 phút, cùng `session_id`. Từ 180/120 cơ sở dữ liệu tự báo người thân có quyền nhận cảnh báo.

**Chế độ trình diễn:** tài khoản có cờ `app_metadata.bp_demo` thì chụp ảnh nào cũng ra số đặt sẵn. Cờ này chỉ người có quyền quản trị Supabase đặt được. Nhớ tắt sau buổi trình diễn, vì số đó vẫn lưu như số đo thường.

### Nhắc thuốc

Lưu đơn bằng RPC `save_med_plan` → `gen_doses` sinh từng cữ vào `dose_events` theo múi giờ người dùng → app đặt báo thức ngay trên máy (mất mạng vẫn kêu) → quá 15 phút máy chủ nhắc lại, quá 45 phút báo người thân.

### SOS

Giữ nút 3 giây → RPC `trigger_sos` → người thân nhận thông báo kèm vị trí → bấm "Tôi đã nhận" (`ack_sos`). Sau 60 giây chưa ai nhận thì báo lại, sau 180 giây nhắc người bấm gọi 115. App không tự gọi 115.

### Gia đình

Người cao tuổi tạo mã 6 số (sống 10 phút, lưu dạng băm) → người thân nhập mã → `family_links` với quyền theo từng nhóm: `health`, `record_bp`, `meds_view`, `meds_edit`, `location`, `profile_edit`, `vy_history`, `alerts`. Mọi chính sách RLS và hàm đều hỏi `can_view` / `can_edit`. Tin nhắn không bao giờ mở cho người thân.

## Thông báo đẩy

Trigger hoặc hàm SQL gọi `notify_push(jsonb)` → `pg_net` gọi Edge Function `push` (kèm bí mật `x-push-secret` lấy từ Vault) → hàm tìm máy nhận, áp tuỳ chọn và giờ yên tĩnh → FCM.

| `type` | Khi nào | Ai nhận |
|---|---|---|
| `message` | Tin nhắn mới | Thành viên phòng |
| `update` | `app_versions` có bản mới | Mọi máy |
| `bp_alert` | Số đo từ 180/120 | Người thân có quyền `alerts` |
| `family_link` | Có người liên kết hoặc gỡ | Người còn lại |
| `nudge` | Người thân nhờ đo huyết áp | Người cao tuổi |
| `meds_changed` | Người thân sửa lịch thuốc | Người cao tuổi |
| `dose_nudge` / `dose_missed` | Quá 15 / 45 phút chưa uống | Người cao tuổi / người thân |
| `sos`, `sos_repeat`, `sos_owner`, `sos_ack` | Các bước của SOS | Người thân / người bấm |
| `digest`, `med_reminder` | Cuối ngày; sắp hết thuốc, sắp tái khám | Người thân; cả hai |
| `demo_alert` | Module camera gọi | Tài khoản bật nhận cảnh báo thử |

`demo_alert` gửi dạng chỉ có dữ liệu để app Android tự bật còi (`AlertReceiver.kt`, `AlertSirenService.kt`) cả khi app đang đóng.

## Quyết định nên biết trước khi sửa

| Quyết định | Lý do |
|---|---|
| Luật trước, mô hình sau | Nhanh, miễn phí, đoán trước được, test được từng câu |
| Máy chủ quyết định, app thực thi | Khoá không xuống app; app luôn kiểm tra lại trước khi làm |
| Một lúc chỉ một giọng nói | Mọi bộ đọc phải qua `core/voice_focus.dart`, nếu không hai giọng chồng nhau |
| Gộp nhiều đường dẫn vào một hàm | Vercel miễn phí cho tối đa 12 hàm mỗi lần triển khai, hiện dùng 11 |
| Mô hình nguy cơ chạy ở máy chủ | Đổi được mà không cần phát hành app; app không tự ghi được kết quả |
| Nhắc việc và thói quen nghe nhạc lưu trên máy | Riêng tư, chạy khi mất mạng. Đổi máy là mất |

## Hạn chế đang có

- Chưa có môi trường thử riêng: mọi người dùng chung cơ sở dữ liệu và máy chủ thật.
- Gói miễn phí: máy chủ tối đa 30 giây mỗi yêu cầu, Supabase tự tạm dừng khi lâu không dùng, không có sao lưu tự động.
- Nhắc việc bằng giọng chưa tách theo tài khoản: hai người dùng chung máy sẽ thấy chung.
- Vy chưa phân biệt được hai liên hệ trùng tên.
- Trang quản trị dùng một tài khoản chung.
- Mốc chia mức nguy cơ sức khoẻ còn tạm, chưa được bác sĩ duyệt.
- iOS chưa phát hành, thông báo đẩy và còi cảnh báo mới làm cho Android.
