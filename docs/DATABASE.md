# Cơ sở dữ liệu (Supabase / Postgres)

Dự án Supabase: **Viegrand** (`jsntzeyrnhwiflydcmfd`, Tokyo). Cập nhật 27/12/2026, đối chiếu trực tiếp với cơ sở dữ liệu thật: **47 bảng, migration 0001–0040 đều đã có đủ**.

> Bảng lịch sử migration của Supabase không đầy đủ, vì nhiều bản chạy bằng SQL editor. Muốn biết một bản đã chạy chưa thì xem bảng hoặc cột của nó có tồn tại không.

## Nguyên tắc

1. Thay đổi = tệp mới trong `supabase/migrations/`, số kế tiếp là **0041**. Không sửa tệp đã chạy. (Số 0013 và 0014 mỗi số có hai tệp, do lịch sử để lại.)
2. **Mọi bảng bật RLS.** App nối thẳng vào cơ sở dữ liệu nên đây là lớp bảo vệ chính, không phải lớp phụ.
3. Bảng không có chính sách nào = app không đọc ghi được, chỉ máy chủ (service role) và hàm SQL. Hiện có 16 bảng như vậy, đánh dấu 🔒 bên dưới.
4. Việc nhiều bước hoặc cần kiểm tra quyền phức tạp thì viết thành hàm `security definer`, đặt `search_path`, thu hồi quyền của `public` và `anon`, rồi cấp cho `authenticated`.
5. App chỉ giữ khoá publishable. Khoá `service_role` bỏ qua RLS, chỉ nằm trên máy chủ.
6. Chạy lên cơ sở dữ liệu thật phải được người phụ trách đồng ý. Sau khi chạy, xem Supabase → Advisors.

## Sơ đồ các bảng chính

```mermaid
erDiagram
  profiles ||--o{ bp_readings : "đo"
  profiles ||--o| health_profile : "có"
  bp_readings ||--o{ health_assessments : "được đánh giá"
  ocr_records ||--o{ bp_readings : "đọc từ ảnh"
  profiles ||--o{ med_plans : "có đơn"
  med_plans ||--o{ med_slots : "gồm cữ"
  med_slots ||--o{ med_items : "gồm thuốc"
  med_plans ||--o{ med_prn : "thuốc khi cần"
  med_slots ||--o{ dose_events : "sinh từng lần uống"
  profiles ||--o{ family_links : "người cao tuổi / người thân"
  profiles ||--o{ sos_events : "báo SOS"
  profiles ||--o| emergency_cards : "thẻ y tế"
  rooms ||--o{ room_members : "có"
  rooms ||--o{ messages : "chứa"
  profiles ||--o{ room_members : "tham gia"
```

Phần lớn khoá ngoại trỏ thẳng vào `auth.users`, cùng `id` với `profiles`; sơ đồ vẽ qua `profiles` cho dễ đọc.

**Tra từng cột, kiểu dữ liệu, ràng buộc, chỉ mục và chính sách RLS: [DATABASE_COT.md](DATABASE_COT.md)** (tạo tự động từ cơ sở dữ liệu thật).

## Bảng

Ký hiệu: `?` = cho phép null, 🔒 = app không truy cập trực tiếp.

### Tài khoản

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `profiles` | `id`, `username?`, `display_name?`, `avatar_url?`, `last_seen_at?`, `timezone`, `role?` | 1-1 với `auth.users`, trigger tự tạo. `username` null = đăng nhập Google chưa hoàn tất. `role`: `elder` / `family`, null = chưa chọn |
| `profile_phones` | `user_id`, `phone` | Để riêng vì `profiles` nhiều người đọc được, số điện thoại thì không |

### Trò chuyện

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `rooms` | `name`, `type` (`group`/`direct`), `direct_key?`, `created_by` | Phòng 1-1 chỉ tạo qua hàm; `direct_key` chống trùng |
| `room_members` | `room_id`, `user_id` | Realtime |
| `messages` | `room_id`, `user_id`, `content`, `image_path?`, `image_expired_at?` | Realtime. Ảnh hết hạn sau 90 ngày |

### Huyết áp và sức khoẻ

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `bp_readings` | `systolic`, `diastolic`, `pulse?`, `measured_at`, `source`, `category` | `category` tự tính theo AHA 2017. `recorded_by` = người thân ghi hộ (null = chính chủ) |
| ↳ phiên đo chuẩn | `session_id?`, `reading_no?`, `context?`, `rested_seconds?`, `protocol_ok?`, `symptoms?` | `protocol_ok` null = số cũ, không rõ có đủ chuẩn |
| `bp_sessions_v` (view) | `session_id`, `readings`, `avg_systolic`, `avg_diastolic`, `category_avg` | Trung bình mỗi phiên đo; theo quyền của `bp_readings` |
| `ocr_records` | `title?`, `raw_text?`, `values?` (`[{label,value,unit}]`), `image_path?` | Ảnh và số đã đọc |
| `health_profile` | `birth_year`, `sex`, các cờ bệnh nền, `height_cm?`, `weight_kg?`, `research_consent?` | Mỗi người một dòng |
| `health_assessments` | `reading_id?`, `level`, `stroke_p`, `heart_p`, `details` | Máy chủ ghi, app chỉ đọc |
| `health_feedback` | `assessment_id`, `verdict`, `note?` | Đợt thử nghiệm |
| `health_qa` | `topic`, `question`, `answer`, `level?` | Hỏi Vy về sức khoẻ, xoá sau 90 ngày |

### Thuốc

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `med_plans` | `owner_id`, `title`, `start_date`, `end_date?`, `recheck_date?`, `status` | Một đơn thuốc |
| `med_slots` | `plan_id`, `label`, `time_local`, `mode` (`bag`/`list`), `days_of_week`, `bags_remaining?` | Một cữ trong ngày (Sáng, Trưa...) |
| `med_items` | `slot_id`, `name`, `strength?`, `qty`, `unit` | Thuốc trong cữ |
| `med_prn` | `plan_id`, `name`, `instruction?`, `max_per_day?` | Thuốc khi cần |
| `dose_events` | `slot_id?`, `due_at`, `window_end`, `status`, `snoozed_until?`, `escalation` | Từng lần uống. `pending` / `taken` / `skipped` / `missed`. Duy nhất theo (`slot_id`, `due_date`) |

### Gia đình và an toàn

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `family_links` | `owner_id` (người cao tuổi), `carer_id` (người thân), `relation`, `perms`, `status` | `relation`: `con`, `chau`, `vo_chong`, `khac`. `status`: `active`, `paused`, `revoked` |
| `family_audit` | `owner_id`, `actor_id?`, `action`, `detail` | Nhật ký ai xem, ai sửa |
| `link_codes` 🔒, `link_attempts` 🔒 | `code_hash`, `expires_at` | Mã mời lưu dạng băm, sống 10 phút; nhập sai nhiều bị chặn |
| `sos_events` | `owner_id`, `lat?`, `lng?`, `status`, `handled_by?`, `cancelled`, `escalation` | |
| `emergency_cards` | `blood_type?`, `allergies?`, `conditions?`, `contacts`, `own_phone?` | Thẻ y tế; Vy lấy số gọi điện ở đây |
| `notice_log` 🔒 | `owner_id`, `kind`, `ref`, `day` | Chống gửi trùng thông báo |

### Vy

| Bảng | Nội dung |
|---|---|
| `voice_prefs` | Cách xưng hô, có đọc lời khuyên sau khi đo không |
| `voice_aliases` | Cách gọi đã học ("con trai" → liên hệ nào) |
| `voice_policy` 🔒 | Một dòng cấu hình: công tắc, hạn mức, mô hình |
| `voice_tiers` 🔒 | Mức riêng từng người (`vip`, `off`) |
| `voice_turns` 🔒 | Thống kê từng lượt, **không có lời nói** |
| `voice_tts_log` 🔒 | Thống kê giọng đọc |
| `live_users` 🔒 | Tài khoản được thử Vy Live |
| `media_daily` | Nghe/xem gì, bao lâu mỗi ngày, để người thân xem |

### Gói, phát hành, thông báo

| Bảng | Nội dung |
|---|---|
| `plans`, `subscriptions`, `plan_settings` 🔒 | Gói Vy Live. Hiện các gói đều đang tắt |
| `app_versions` | Bản app mới nhất theo `platform`: `android`, `android_preview`. **Sửa bảng này là gửi thông báo cập nhật tới mọi máy** |
| `preview_testers` | Ai thấy bản thử |
| `app_flags` | Công tắc tính năng: `community`, `camera` |
| `device_tokens`, `push_prefs` | Máy nhận thông báo; tuỳ chọn và giờ yên tĩnh |

### Hệ thống và thử nghiệm

| Bảng | Nội dung |
|---|---|
| `events` | Nhật ký thao tác, lỗi app (`app_error`), giữ 90 ngày |
| `provider_keys` 🔒 | Khoá các hãng AI, đã mã hoá |
| `admin_audit` 🔒 | Nhật ký quản trị, trigger chặn sửa và xoá |
| `api_rate` 🔒 | Đếm giới hạn tần suất |
| `demo_alert_targets` 🔒, `demo_alerts` 🔒, `demo_alert_images` 🔒 | Cảnh báo thử từ camera. Ảnh giữ 1 ngày |
| `demo_vitals` 🔒 | Nhịp tim, nhịp thở thử nghiệm qua WiFi, chỉ giữ bản mới nhất. **Không phải số y tế** |

## Quyền của người thân

`family_links.perms` có 8 mục bật/tắt: `health`, `record_bp`, `meds_view`, `meds_edit`, `location`, `profile_edit`, `vy_history`, `alerts`. Mặc định bật hết trừ `profile_edit` và `vy_history`.

- `can_view(owner, kind)` và `can_edit(owner, kind)` là hai hàm mà RLS và RPC đều dùng. Bảng mới có dữ liệu của người cao tuổi thì chính sách cho người thân phải gọi hai hàm này.
- Người thân **không bao giờ** đọc được: tin nhắn, `voice_*`, `ocr_records`, `health_feedback`, `push_prefs`, `device_tokens`.

## Hàm app gọi được (RPC)

Tất cả cần đăng nhập, trừ `is_username_available`.

| Nhóm | Hàm |
|---|---|
| Tài khoản | `is_username_available(p_username)`, `set_my_role(p_role)`, `register_device(p_token, p_platform)`, `unregister_device(p_token)` |
| Trò chuyện | `my_rooms()`, `create_group_room(p_name)`, `create_or_get_direct_room(p_username)`, `add_member_by_username(p_room, p_username)`, `community_users(p_query, p_limit)` |
| Gia đình | `my_family()`, `create_link_code()`, `redeem_link_code(p_code, p_relation)`, `revoke_link(p_link)`, `set_link_perms(p_link, p_perms, p_status)`, `log_family_event(p_owner, p_action, p_detail)`, `nudge_measure(p_owner)` |
| Thuốc | `save_med_plan(p_owner, p_plan, p_replace)`, `end_med_plan(p_plan)`, `set_dose(p_event, p_status, p_snooze_min)` |
| An toàn | `trigger_sos(p_lat, p_lng)`, `update_sos_location(p_id, p_lat, p_lng)`, `ack_sos(p_id)`, `cancel_sos(p_id)`, `save_emergency_card(p_owner, p_card)` |
| Gói | `plan_overview()`, `request_subscription(p_plan)`, `cancel_my_pending_subscription()` |
| Giải trí | `add_media_time(p_topic, p_seconds, p_plays)` |
| Thử nghiệm | `demo_alert_join(p_on)`, `demo_alert_me()`, `demo_alert_mine(p_id)`, `demo_alert_image(p_id)`, `ack_demo_alert(p_id)`, `demo_vitals_latest()` |
| Dùng trong RLS | `is_room_member`, `can_view`, `can_edit`, `chat_image_room_ok` |

Chỉ máy chủ hoặc cron gọi: `admin_stats`, `admin_voice_stats`, `admin_health_trial`, `consume_rate`, `consume_tts`, `has_live_plan`, `demo_alert_fire`, `demo_alert_set_image`, `demo_alert_status`, `demo_vitals_put`, `gen_doses`, `maintain_doses`, `meds_escalate`, `sos_escalate`, `family_daily`, `notice_once`, `notify_push`.

## Trigger và hàm nền

| Bảng | Hàm | Việc |
|---|---|---|
| `auth.users` | `handle_new_user`, `sync_profile_role` | Tạo `profiles` khi đăng ký; chép vai trò sang `profiles` |
| `messages` | `trg_push_message`, `messages_image_limit` | Gửi thông báo; tối đa 30 ảnh mỗi người trong 24 giờ |
| `bp_readings` | `trg_push_bp` | Báo người thân khi số đo từ 180/120 |
| `family_links` | `trg_push_link` | Báo khi liên kết hoặc gỡ |
| `app_versions` | `trg_push_update` | Báo có bản app mới |
| `events` | `events_rate_limit` | Tối đa 120 sự kiện mỗi người mỗi phút |
| `media_daily` | `media_daily_prune` | Xoá dòng quá 60 ngày của người đó khi ghi mới |
| `profile_phones` | `profile_phones_touch` | Cập nhật `updated_at` |
| `admin_audit` | `admin_audit_immutable` | Chặn sửa và xoá |

`bp_category(sys, dia)` là hàm tính mức huyết áp, dùng cho cột `category` và view `bp_sessions_v`.

## Việc tự chạy (pg_cron)

Giờ UTC, cộng 7 ra giờ Việt Nam.

| Việc | Lịch | Làm gì |
|---|---|---|
| `meds-escalate` | mỗi phút | Cữ quá 15 phút nhắc lại, quá 45 phút báo người thân |
| `sos-escalate` | mỗi phút | SOS chưa ai nhận: 60 giây báo lại, 180 giây nhắc gọi 115 |
| `meds-maintain` | 10 phút | Sinh cữ mới, đánh dấu cữ bỏ lỡ |
| `family-daily` | 10 phút | Tóm tắt cuối ngày, sắp hết thuốc, tái khám (theo giờ từng người) |
| `expire-subscriptions` | 00:05 | Hết hạn gói |
| `prune-*` | hằng ngày | Xoá: `events`, `voice_turns`, `voice_tts_log` sau 90 ngày; `admin_audit` 180 ngày; `link_codes` 7 ngày; `api_rate` 3 ngày |

## Kho tệp (Storage)

| Bucket | Công khai | Dùng cho |
|---|---|---|
| `avatars` | Có | Ảnh đại diện; mỗi người chỉ ghi thư mục của mình |
| `ocr-images` | Không | Ảnh máy đo; xem qua đường dẫn ký tạm |
| `chat-images` | Không | Ảnh trong chat; thành viên phòng mới xem được |
| `tts-cache` | Không | Câu đọc sẵn của Vy |
| `camera-demo` | Có | Video mẫu cho màn camera |
| `app-releases` | Có | Không còn dùng, APK nằm ở GitHub Releases |

## Kiểm tra quyền

`supabase/tests/family_rls.sql`, `meds_rls.sql`, `safety_rls.sql`. Mỗi tệp tạo dữ liệu thử, kiểm tra, rồi **cố ý báo lỗi `TEST_PASSED`** để huỷ hết dữ liệu. Thấy lỗi khác `TEST_PASSED` là hỏng.

Đổi chính sách hoặc quyền gia đình thì phải chạy lại ba tệp này.

## Gói miễn phí: cần nhớ

- **Không có sao lưu tự động.** Cấu trúc nằm trong git, dữ liệu thì không. Nên xuất `pg_dump` định kỳ, cất ở nơi riêng tư.
- Lâu không dùng thì dự án tự tạm dừng: mở app trước buổi trình diễn.
- Giới hạn 500 MB dữ liệu, 1 GB tệp.

## Việc nên làm

Bộ kiểm tra của Supabase (27/12/2026) còn nhắc, chưa sửa:

- `trg_push_bp`, `trg_push_link`, `trg_push_message`, `trg_push_update` chưa thu hồi quyền gọi của `anon`. Đây là hàm trigger nên không gọi trực tiếp được, nhưng nên thu hồi cho gọn.
- Chưa bật kiểm tra mật khẩu đã bị lộ ở phần đăng nhập.

`is_username_available` công khai là cố ý (form đăng ký cần), `rls_auto_enable` do Supabase tạo.

## Lịch sử migration

| Tệp | Nội dung |
|---|---|
| 0001–0004 | Tài khoản, phòng chat, tin nhắn, chat 1-1 |
| 0005 | OCR |
| 0006, 0011 | Nhật ký `events` |
| 0007 | Huyết áp |
| 0008–0010 | Siết quyền, index, thống kê, giới hạn tần suất |
| 0012 | Vy |
| 0013 (hai tệp) | Ảnh trong chat; hồ sơ và đánh giá sức khoẻ |
| 0014 (hai tệp) | `app_versions`; hỏi Vy về sức khoẻ |
| 0015–0018 | Cộng đồng, thử nghiệm sức khoẻ, tin cuối, đọc lời khuyên |
| 0019 | Thông báo đẩy |
| 0020 | Thêm mục vào hồ sơ sức khoẻ |
| 0021–0023 | Gia đình: liên kết, quyền, thông báo |
| 0024–0025 | Thuốc |
| 0026 | SOS, thẻ y tế, tóm tắt ngày, giờ yên tĩnh |
| 0027 | Vai trò |
| 0028 | Camera |
| 0029 | Khoá OpenAI mã hoá, danh sách Vy Live, nhật ký quản trị |
| 0030 | Số điện thoại |
| 0031–0032 | Gói Vy Live |
| 0033 | SOS kèm vị trí, báo lại |
| 0034 | Kênh bản thử |
| 0035 | Phiên đo huyết áp chuẩn |
| 0036 | Tóm tắt nghe/xem |
| 0037–0039 | Cảnh báo thử từ camera, tự bật nhận, ảnh kèm |
| 0040 | Nhịp tim, nhịp thở thử nghiệm |

Một số tệp migration nhắc tới `docs/VOICE_AGENT.md` và `docs/PREMIUM_LIVE_DESIGN.md`; hai tài liệu đó nay ở `docs/thiet_ke/`.
