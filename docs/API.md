# Máy chủ (`api/`)

Cập nhật: 27/12/2026. Địa chỉ thật: `https://vgsvthm.vercel.app` (vì sao còn tên cũ: xem [README](../README.md)).

Vercel Functions viết bằng TypeScript, vùng Tokyo (`hnd1`, gần Supabase), tối đa 30 giây mỗi yêu cầu. Không có framework, không có thư viện ngoài lúc chạy: dùng `fetch` và `node:crypto`.

## Cấu trúc

```
api/
├─ [op].ts                 /api/llm, /api/stt, /api/tts → _lib/proxy/*
├─ alert/[action].ts       /api/alert/trigger, status, vitals → _lib/alert_*.ts
├─ voice/turn.ts           một lượt nói với Vy, mở phiên Vy Live
├─ voice/tts.ts            giọng đọc ElevenLabs
├─ ocr.ts                  đọc ảnh máy đo, ảnh số liệu, chữ đơn thuốc
├─ health-risk.ts          tính nguy cơ sức khoẻ
├─ youtube.ts              tìm video
├─ admin/{login,stats,settings}.ts
├─ cron/prune-chat-images.ts
├─ _lib/                   mã dùng chung (thư mục có dấu _ không thành đường dẫn)
└─ _tests/                 test, chạy bằng `npm test`
```

**Tối đa 12 hàm mỗi lần triển khai, đang dùng 11.** Mỗi tệp `.ts` ngoài `_lib` và `_tests` là một hàm. Đường dẫn mới nên gộp vào hàm có sẵn theo kiểu `[action].ts`.

## Quy ước chung

- App gọi kèm `Authorization: Bearer <access token Supabase>`. `requireUser()` hỏi Supabase, sai thì 401.
- Thân gửi và nhận là JSON, trừ giọng đọc trả `audio/mpeg`. Vercel giới hạn thân khoảng 4,5 MB.
- Lỗi trả `{ "error": "mã_ngắn" }`: 400 sai dữ liệu, 401 chưa đăng nhập, 413 quá lớn, 429 quá giới hạn, 502 nhà cung cấp lỗi, 503 đang tắt hoặc chưa cấu hình.
- Giới hạn tần suất đếm theo người dùng trong bảng `api_rate`; cơ sở dữ liệu lỗi thì đếm tạm trong bộ nhớ.

## Đường dẫn cho app

| Đường dẫn | Gửi | Nhận | Giới hạn |
|---|---|---|---|
| `POST /api/voice/turn` | Xem mục dưới | Xem mục dưới | `turns_per_min`, `turns_per_day` trong `voice_policy` |
| `POST /api/voice/tts` | `{text}` (≤300 ký tự) | 200 mp3, hoặc **204** = app tự đọc bằng giọng máy | 20/phút, 400/ngày + hạn mức ElevenLabs |
| `POST /api/ocr` | `{image, mode?}`; `mode:"bp"` cho máy đo. Hoặc `{mode:"med_text", text}` cho đơn thuốc | Các số đọc được; hoặc danh sách thuốc | 6/phút, 30/ngày |
| `POST /api/health-risk` | (không cần) | Mức nguy cơ, lý do, chi tiết, `cached` | 10/phút, 200/ngày |
| `POST /api/youtube` | `{q, limit?}` (tối đa 20) | `{items}` | 10/phút, 60/ngày |
| `POST /api/llm`, `/api/stt`, `/api/tts` | Proxy đơn giản, có từ bản đầu | `{text}` hoặc mp3 | 20, 10, 10/phút |

Ghi chú:

- `ocr` với đơn thuốc: app nhận chữ trên máy, **che thông tin cá nhân rồi mới gửi chữ**, không gửi ảnh.
- `health-risk` tự đọc hồ sơ và 10 lần đo gần nhất từ cơ sở dữ liệu, không nhận số từ app. 409 `no_profile` hoặc `no_reading` khi thiếu dữ liệu.
- `youtube` lọc an toàn mức cao, nhớ kết quả 6 giờ.

### `POST /api/voice/turn`

```jsonc
{
  "session_id": "…", "turn_no": 3,
  "input": { "text": "nhắn con trai là mẹ khoẻ" },       // hoặc { "audio_b64", "mime", "duration_ms" }
  "state": { "task": null, "pending": null, "expects": "command", "choices": [], "alias_phrase": null },
  "ui": {
    "screen": "home", "room_id": null, "honorific": "bác",
    "contacts": [{ "id": "…", "kind": "direct", "name": "Minh", "username": "minh", "aliases": ["con trai"] }],
    "context": { "controls": [], "lists": [] }             // nút và danh sách đang hiện trên màn
  }
}
```

Nhận về:

```jsonc
{
  "transcript": "…",
  "stt": { },
  "decision": {
    "action": "confirm",            // ask | confirm | execute | answer | cancel | unsupported | repeat
    "intent": "send_message",
    "task": { "intent": "send_message", "slots": { } },
    "pending": "…", "expects": "yes_no", "choices": [],
    "say": "Con gửi cho Minh: …", "say_class": "important",
    "chips": ["Gửi", "Sửa", "Hủy"], "expects_reply": true, "end_session": false, "alias_phrase": null
  },
  "meta": { }
}
```

- Máy chủ **không nhớ hội thoại**: app gửi lại `state` nhận được ở lượt trước.
- Giới hạn đầu vào: chữ ≤500 ký tự, tiếng ≤4 triệu ký tự base64, ≤60 liên hệ.
- `{"mode":"ping"}` trả 204, dùng để đánh thức máy chủ. `{"mode":"live_start", …}` mở phiên Vy Live.
- Mỗi lượt ghi một dòng `voice_turns`: ý định, thời gian, nhà cung cấp. **Không ghi lời người dùng.**

## Bộ não của Vy (`_lib/voice/`)

| Tệp | Việc |
|---|---|
| `dm.ts` | Trung tâm: `step()` nhận câu nói + trạng thái, trả quyết định. Từ khẩn cấp, SOS, gọi điện, tin nhắn, xác nhận, tìm người nhận |
| `ui_cmd.ts` | Ghép câu nói với nút và danh sách đang hiện trên màn hình ("bấm cái thứ hai") |
| `dialect.ts` | Đưa cách nói miền Nam về chuẩn ("coi" → "xem") |
| `nav.ts` | Mở màn, bỏ qua cữ thuốc, hỏi lịch sử huyết áp |
| `daily.ts` | Hỏi giờ, đặt nhắc việc, cỡ chữ, câu an toàn về thuốc và ngưỡng huyết áp |
| `family.ts` | Người thân hỏi "mẹ uống thuốc chưa" |
| `video_nlu.ts` | Nhạc, video, thói quen nghe, cuộn danh sách |
| `health_say.ts`, `health_voice.ts` | Trả lời về sức khoẻ từ khuôn câu + số liệu thật |
| `bp_guard.ts` | Chặn lời khuyên bị cấm quanh huyết áp |
| `msg_refine.ts` | Sửa dấu câu, lỗi nghe cho tin nhắn; kiểm bằng luật để mô hình không viết lại ý |
| `stt_guard.ts` | Loại câu Whisper bịa ra từ tiếng ồn |
| `live.ts`, `live_start.ts` | Vy Live |
| `keys.ts`, `providers.ts` | Gọi các hãng AI, xoay vòng khoá |
| `gate.ts` | Chọn giọng ElevenLabs hay giọng máy theo hạn mức |

Ý định máy chủ trả về phải có nhánh tương ứng trong `VoiceActions.execute()` ở app.

**Thêm một lệnh mới cho Vy:**

1. Viết test câu nói trước trong `_tests/` (cả câu không dấu, giọng miền Nam, câu dễ nhầm).
2. Thêm luật nhận biết, thêm ý định vào `REQUIRED` của `dm.ts`, và vào `SYSTEM` trong `voice/turn.ts` nếu muốn mô hình cũng nhận ra.
3. Thêm nhánh `case` trong `voice_actions.dart`.
4. Ghi vào [APP_MAP.md](APP_MAP.md).

Danh sách từ khẩn cấp nằm ở **hai nơi** và phải giống nhau: `EMERGENCY` trong `dm.ts` và `emergencyWords` trong `live_hybrid.dart`. Có test so hai bên.

## Mô hình nguy cơ sức khoẻ (`_lib/health/`)

`models.ts` là hệ số mô hình, do `scripts/export_health_models.py` sinh ra, **không sửa tay**. `risk.ts` tính nguy cơ và chia mức. `bp_protocol.ts` là quy tắc đo chuẩn. Kết quả ghi vào `health_assessments`.

## Khoá các hãng AI

- Nguồn khoá: biến môi trường Vercel và bảng `provider_keys` (thêm qua `/admin`, mã hoá AES-256-GCM bằng `KEY_ENCRYPTION_SECRET`).
- Nhiều khoá thì dùng xoay vòng. Khoá lỗi tự nghỉ: sai khoá 1 giờ, hết hạn mức 6 giờ, quá nhanh theo thời gian hãng báo (mặc định 60 giây), hãng lỗi 30 giây, mạng lỗi 15 giây.
- Còn một bộ xoay vòng cũ (`_lib/router.ts`, `keypool.ts`) phục vụ các proxy và OCR.

## Cảnh báo từ camera

`/api/alert/trigger`, `/status`, `/vitals` dùng khoá riêng ở header `x-alert-key`, không dùng tài khoản người dùng. Chi tiết: [API_CANH_BAO_DEMO.md](API_CANH_BAO_DEMO.md).

## Quản trị

| Đường dẫn | Việc |
|---|---|
| `POST /api/admin/login` | `{user, pass}` → `{token}` sống 12 giờ. Giới hạn số lần thử theo IP và toàn hệ thống |
| `GET /api/admin/stats?kind=app\|voice\|health` | Số liệu tổng hợp tính bằng SQL |
| `GET /api/admin/settings` | Khoá (chỉ 4 ký tự cuối), hạn mức, danh sách Live, nhật ký. `?view=plans`: gói |
| `POST /api/admin/settings` | `action`: `add_key`, `toggle_key`, `delete_key`, `test_key`, `set_policy`, `set_tier`, `live_add_user`, `live_remove_user`, và các việc về gói |

Việc nhạy cảm đòi đăng nhập trong 15 phút gần nhất (`reauth_required`). Mọi thao tác ghi `admin_audit`.

## Việc theo lịch

`/api/cron/prune-chat-images` chạy 03:23 UTC mỗi ngày: xoá ảnh chat và lịch sử hỏi sức khoẻ quá 90 ngày. Các việc theo giờ khác chạy trong Postgres, xem [DATABASE.md](DATABASE.md#việc-tự-chạy-pg_cron).

## Chạy và kiểm tra

```bash
cd api
npm install
npx tsc --noEmit
npm test
```

Test dùng `node --test`, không cần khoá và không gọi mạng. Vì chạy TypeScript trực tiếp, tệp `_lib` nào cần test riêng thì không được kéo theo tệp phụ thuộc Vercel. `_tests/llm_catalog.ts` gọi mô hình thật, cần khoá Groq, không nằm trong `npm test`.

Thử với máy chủ thật trước khi gộp: Vercel tạo bản xem trước cho mỗi pull request, nhưng phần lớn biến bí mật chỉ đặt cho Production nên bản xem trước không chạy đủ tính năng AI.
