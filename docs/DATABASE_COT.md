# Tra cứu từng bảng, từng cột

Tạo tự động ngày 27/12/2026 từ cơ sở dữ liệu thật: 47 bảng, 1 view. **Đừng sửa tay**; chạy `python scripts/make_db_doc.py` sau mỗi migration.

Ý nghĩa các bảng, hàm và việc tự chạy: [DATABASE.md](DATABASE.md).

[admin_audit](#admin_audit) · [api_rate](#api_rate) · [app_flags](#app_flags) · [app_versions](#app_versions) · [bp_readings](#bp_readings) · [bp_sessions_v](#bp_sessions_v-view) · [demo_alert_images](#demo_alert_images) · [demo_alert_targets](#demo_alert_targets) · [demo_alerts](#demo_alerts) · [demo_vitals](#demo_vitals) · [device_tokens](#device_tokens) · [dose_events](#dose_events) · [emergency_cards](#emergency_cards) · [events](#events) · [family_audit](#family_audit) · [family_links](#family_links) · [health_assessments](#health_assessments) · [health_feedback](#health_feedback) · [health_profile](#health_profile) · [health_qa](#health_qa) · [link_attempts](#link_attempts) · [link_codes](#link_codes) · [live_users](#live_users) · [med_items](#med_items) · [med_plans](#med_plans) · [med_prn](#med_prn) · [med_slots](#med_slots) · [media_daily](#media_daily) · [messages](#messages) · [notice_log](#notice_log) · [ocr_records](#ocr_records) · [plan_settings](#plan_settings) · [plans](#plans) · [preview_testers](#preview_testers) · [profile_phones](#profile_phones) · [profiles](#profiles) · [provider_keys](#provider_keys) · [push_prefs](#push_prefs) · [room_members](#room_members) · [rooms](#rooms) · [sos_events](#sos_events) · [subscriptions](#subscriptions) · [voice_aliases](#voice_aliases) · [voice_policy](#voice_policy) · [voice_prefs](#voice_prefs) · [voice_tiers](#voice_tiers) · [voice_tts_log](#voice_tts_log) · [voice_turns](#voice_turns)

## `admin_audit`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `ts` | timestamp with time zone | có | `now()` |  |
| `actor` | text | có | `'admin'::text` |  |
| `ip_hash` | text | không |  |  |
| `action` | text | có |  |  |
| `target` | text | không |  |  |
| `detail` | jsonb | có | `'{}'::jsonb` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((char_length(action) <= 60))`
- `CHECK ((char_length(actor) <= 60))`
- `CHECK (((ip_hash IS NULL) OR (char_length(ip_hash) <= 32)))`
- `CHECK (((target IS NULL) OR (char_length(target) <= 120)))`

Chỉ mục thêm:

- `INDEX admin_audit_ts_idx ON public.admin_audit USING btree (ts DESC)`

Trigger:

- `admin_audit_no_change → admin_audit_immutable()`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `api_rate`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `key` | text | có |  |  |
| `window_start` | timestamp with time zone | có |  |  |
| `hits` | integer | có | `0` |  |

Khoá:

- `PRIMARY KEY (key, window_start)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `app_flags`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `key` | text | có |  |  |
| `enabled` | boolean | có | `false` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (key)`

Quyền (RLS):

- **đọc**: khi `true`

## `app_versions`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `platform` | text | có |  |  |
| `latest_build` | integer | có |  |  |
| `latest_name` | text | có |  |  |
| `min_supported_build` | integer | có | `1` |  |
| `apk_url` | text | không |  |  |
| `apk_sha256` | text | không |  |  |
| `notes` | text | có | `''::text` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (platform)`

Ràng buộc:

- `CHECK (((apk_sha256 IS NULL) OR (apk_sha256 ~ '^[0-9a-f]{64}$'::text)))`
- `CHECK ((latest_build > 0))`
- `CHECK ((min_supported_build <= latest_build))`
- `CHECK ((min_supported_build > 0))`
- `CHECK ((platform = ANY (ARRAY['android'::text, 'android_preview'::text])))`

Trigger:

- `push_on_update → trg_push_update()`

Quyền (RLS):

- **đọc**: khi `((platform = 'android'::text) OR (EXISTS ( SELECT 1 FROM preview_testers t WHERE (t.user_id = auth.uid()))))`

## `bp_readings`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `systolic` | smallint | có |  |  |
| `diastolic` | smallint | có |  |  |
| `pulse` | smallint | không |  |  |
| `measured_at` | timestamp with time zone | có | `now()` |  |
| `source` | text | có | `'ocr_ai'::text` |  |
| `ocr_record_id` | uuid | không |  | → `ocr_records.id`, xoá thì để trống |
| `note` | text | không |  |  |
| `category` | text | không | tự tính |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `recorded_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `session_id` | uuid | không |  |  |
| `reading_no` | smallint | không |  |  |
| `context` | text[] | không |  |  |
| `rested_seconds` | integer | không |  |  |
| `protocol_ok` | boolean | không |  |  |
| `symptoms` | text[] | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((context <@ ARRAY['woke_up'::text, 'exertion'::text, 'caffeine_smoke'::text, 'rested'::text]))`
- `CHECK (((diastolic >= 30) AND (diastolic <= 200)))`
- `CHECK ((char_length(note) <= 500))`
- `CHECK (((pulse >= 20) AND (pulse <= 250)))`
- `CHECK (((reading_no >= 1) AND (reading_no <= 3)))`
- `CHECK (((rested_seconds >= 0) AND (rested_seconds <= 7200)))`
- `CHECK ((source = ANY (ARRAY['ocr_ai'::text, 'ocr_local'::text, 'manual'::text])))`
- `CHECK ((symptoms <@ ARRAY['chest_pain'::text, 'short_breath'::text, 'numb_weak'::text, 'speech_vision'::text, 'none'::text]))`
- `CHECK (((systolic >= 50) AND (systolic <= 300)))`
- `CHECK ((systolic > diastolic))`

Chỉ mục thêm:

- `INDEX bp_readings_session_idx ON public.bp_readings USING btree (session_id) WHERE (session_id IS NOT NULL)`
- `INDEX bp_readings_time_idx ON public.bp_readings USING btree (measured_at DESC)`
- `INDEX bp_readings_user_time_idx ON public.bp_readings USING btree (user_id, measured_at DESC)`

Trigger:

- `push_on_bp → trg_push_bp()`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **thêm**: giá trị ghi phải thoả `((user_id <> auth.uid()) AND (recorded_by = auth.uid()) AND can_edit(user_id, 'record_bp'::text))`
- **thêm**: giá trị ghi phải thoả `(user_id = auth.uid())`
- **đọc**: khi `((user_id <> auth.uid()) AND can_view(user_id, 'health'::text))`
- **đọc**: khi `(user_id = auth.uid())`
- **sửa**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `bp_sessions_v` (view)

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid |  |  |  |
| `session_id` | uuid |  |  |  |
| `started_at` | timestamp with time zone |  |  |  |
| `readings` | bigint |  |  |  |
| `avg_systolic` | smallint |  |  |  |
| `avg_diastolic` | smallint |  |  |  |
| `category_avg` | text |  |  |  |
| `protocol_ok` | boolean |  |  |  |

Quyền: theo RLS của bảng gốc (`security_invoker`).

## `demo_alert_images`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `alert_id` | uuid | có |  | → `demo_alerts.id`, xoá theo |
| `jpeg` | text | có |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (alert_id)`

Ràng buộc:

- `CHECK (((length(jpeg) >= 100) AND (length(jpeg) <= 420000)))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `demo_alert_targets`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `label` | text | có |  |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `enabled` | boolean | có | `true` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (label)`

Ràng buộc:

- `CHECK ((label ~ '^[a-z0-9_-]{2,30}$'::text))`

Chỉ mục thêm:

- `INDEX demo_alert_targets_user_idx ON public.demo_alert_targets USING btree (user_id)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `demo_alerts`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `event_id` | text | có |  |  |
| `source` | text | có |  |  |
| `kind` | text | có |  |  |
| `message` | text | có | `''::text` |  |
| `camera` | text | có | `''::text` |  |
| `recipients` | integer | có | `0` |  |
| `recipient_ids` | uuid[] | có | `'{}'::uuid[]` |  |
| `acked_at` | timestamp with time zone | không |  |  |
| `acked_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `UNIQUE (event_id)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((kind = ANY (ARRAY['fall'::text, 'danger'::text, 'sos'::text, 'test'::text])))`

Chỉ mục thêm:

- `INDEX demo_alerts_src_idx ON public.demo_alerts USING btree (source, kind, created_at DESC)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `demo_vitals`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `device_id` | text | có |  |  |
| `ts` | timestamp with time zone | có |  |  |
| `heart_bpm` | numeric(5,1) | không |  |  |
| `heart_quality` | text | có |  |  |
| `breath_bpm` | numeric(5,1) | không |  |  |
| `breath_quality` | text | có |  |  |
| `moving` | boolean | có |  |  |
| `simulated` | boolean | có |  |  |
| `received_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (device_id)`

Ràng buộc:

- `CHECK ((breath_quality = ANY (ARRAY['weak'::text, 'peak'::text])))`
- `CHECK ((device_id ~ '^[A-Za-z0-9_-]{2,40}$'::text))`
- `CHECK ((heart_quality = ANY (ARRAY['weak'::text, 'peak'::text])))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `device_tokens`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `token` | text | có |  |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `platform` | text | có | `'android'::text` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (token)`

Ràng buộc:

- `CHECK (((char_length(token) >= 20) AND (char_length(token) <= 4096)))`

Chỉ mục thêm:

- `INDEX device_tokens_user_idx ON public.device_tokens USING btree (user_id)`

Quyền (RLS):

- **đọc**: khi `(user_id = auth.uid())`

## `dose_events`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `plan_id` | uuid | không |  | → `med_plans.id`, xoá thì để trống |
| `slot_id` | uuid | không |  | → `med_slots.id`, xoá thì để trống |
| `slot_label` | text | có |  |  |
| `mode` | text | có | `'bag'::text` |  |
| `items` | jsonb | có | `'[]'::jsonb` |  |
| `due_date` | date | có |  |  |
| `due_at` | timestamp with time zone | có |  |  |
| `window_end` | timestamp with time zone | có |  |  |
| `status` | text | có | `'pending'::text` |  |
| `acted_at` | timestamp with time zone | không |  |  |
| `acted_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `snoozed_until` | timestamp with time zone | không |  |  |
| `escalation` | smallint | có | `0` |  |

Khoá:

- `UNIQUE (slot_id, due_date)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((status = ANY (ARRAY['pending'::text, 'taken'::text, 'skipped'::text, 'missed'::text])))`

Chỉ mục thêm:

- `INDEX dose_events_owner_idx ON public.dose_events USING btree (owner_id, due_at)`
- `INDEX dose_events_pending_idx ON public.dose_events USING btree (due_at) WHERE (status = 'pending'::text)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'meds_view'::text)`

## `emergency_cards`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `blood_type` | text | không |  |  |
| `allergies` | text | không |  |  |
| `conditions` | text | không |  |  |
| `own_phone` | text | không |  |  |
| `contacts` | jsonb | có | `'[]'::jsonb` |  |
| `note` | text | không |  |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |
| `updated_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |

Khoá:

- `PRIMARY KEY (owner_id)`

Quyền (RLS):

- **đọc**: khi `(can_view(owner_id, 'health'::text) OR can_view(owner_id, 'alerts'::text))`

## `events`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `name` | text | có |  |  |
| `screen` | text | không |  |  |
| `props` | jsonb | có | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 60)))`
- `CHECK ((name ~ '^[a-z][a-z0-9_]{0,39}$'::text))`
- `CHECK ((jsonb_typeof(props) = 'object'::text))`
- `CHECK ((octet_length((props)::text) <= 1024))`
- `CHECK ((char_length(screen) <= 60))`

Chỉ mục thêm:

- `INDEX events_created_idx ON public.events USING btree (created_at DESC)`
- `INDEX events_user_idx ON public.events USING btree (user_id, created_at DESC)`

Trigger:

- `events_rate_limit → events_rate_limit()`

Quyền (RLS):

- **thêm**: giá trị ghi phải thoả `(user_id = auth.uid())`

## `family_audit`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `actor_id` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `action` | text | có |  |  |
| `detail` | jsonb | có | `'{}'::jsonb` |  |
| `at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX family_audit_owner_idx ON public.family_audit USING btree (owner_id, at DESC)`

Quyền (RLS):

- **đọc**: khi `(owner_id = auth.uid())`

## `family_links`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `carer_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `relation` | text | có | `'con'::text` |  |
| `perms` | jsonb | có | `'{"alerts": true, "health": true, "location": true, "meds_edit": true, "meds_view": true, "record_bp": true, "vy_history": false, "profile_edit": false}'::jsonb` |  |
| `status` | text | có | `'active'::text` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `revoked_at` | timestamp with time zone | không |  |  |
| `revoked_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |

Khoá:

- `UNIQUE (owner_id, carer_id)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((owner_id <> carer_id))`
- `CHECK ((relation = ANY (ARRAY['con'::text, 'chau'::text, 'vo_chong'::text, 'khac'::text])))`
- `CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'revoked'::text])))`

Chỉ mục thêm:

- `INDEX family_links_carer_idx ON public.family_links USING btree (carer_id, owner_id) WHERE (status = 'active'::text)`
- `INDEX family_links_owner_idx ON public.family_links USING btree (owner_id, carer_id) WHERE (status = 'active'::text)`

Trigger:

- `push_on_link → trg_push_link()`

Quyền (RLS):

- **đọc**: khi `((owner_id = auth.uid()) OR (carer_id = auth.uid()))`

## `health_assessments`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `reading_id` | uuid | không |  | → `bp_readings.id`, xoá thì để trống |
| `level` | text | có |  |  |
| `stroke_p` | real | có |  |  |
| `heart_p` | real | có |  |  |
| `details` | jsonb | có | `'{}'::jsonb` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((level = ANY (ARRAY['low'::text, 'attention'::text, 'high'::text, 'urgent'::text])))`

Chỉ mục thêm:

- `INDEX health_assessments_user_time_idx ON public.health_assessments USING btree (user_id, created_at DESC)`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **đọc**: khi `((user_id <> auth.uid()) AND can_view(user_id, 'health'::text))`
- **đọc**: khi `(user_id = auth.uid())`

## `health_feedback`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `assessment_id` | uuid | có |  | → `health_assessments.id`, xoá theo |
| `verdict` | text | có |  |  |
| `level` | text | không |  |  |
| `note` | text | không |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `UNIQUE (user_id, assessment_id)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((level = ANY (ARRAY['low'::text, 'attention'::text, 'high'::text, 'urgent'::text])))`
- `CHECK ((char_length(note) <= 300))`
- `CHECK ((verdict = ANY (ARRAY['right'::text, 'wrong'::text, 'unsure'::text])))`

Chỉ mục thêm:

- `INDEX health_feedback_time_idx ON public.health_feedback USING btree (created_at DESC)`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **thêm**: giá trị ghi phải thoả `((user_id = auth.uid()) AND (EXISTS ( SELECT 1 FROM health_profile p WHERE ((p.user_id = auth.uid()) AND (p.research_consent IS TRUE)))))`
- **đọc**: khi `(user_id = auth.uid())`
- **sửa**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `((user_id = auth.uid()) AND (EXISTS ( SELECT 1 FROM health_profile p WHERE ((p.user_id = auth.uid()) AND (p.research_consent IS TRUE)))))`

## `health_profile`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `birth_year` | smallint | có |  |  |
| `sex` | text | có |  |  |
| `has_hypertension` | boolean | không |  |  |
| `has_heart_disease` | boolean | không |  |  |
| `is_smoker` | boolean | không |  |  |
| `on_bp_meds` | boolean | không |  |  |
| `has_diabetes` | boolean | không |  |  |
| `had_stroke` | boolean | không |  |  |
| `consented_at` | timestamp with time zone | có | `now()` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |
| `research_consent` | boolean | không |  |  |
| `research_consent_at` | timestamp with time zone | không |  |  |
| `high_cholesterol` | boolean | không |  |  |
| `difficulty_walking` | boolean | không |  |  |
| `height_cm` | smallint | không |  |  |
| `weight_kg` | smallint | không |  |  |

Khoá:

- `PRIMARY KEY (user_id)`

Ràng buộc:

- `CHECK (((birth_year >= 1900) AND (birth_year <= 2100)))`
- `CHECK (((height_cm IS NULL) OR ((height_cm >= 100) AND (height_cm <= 230))))`
- `CHECK ((sex = ANY (ARRAY['male'::text, 'female'::text])))`
- `CHECK (((weight_kg IS NULL) OR ((weight_kg >= 25) AND (weight_kg <= 250))))`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **thêm**: giá trị ghi phải thoả `(user_id = auth.uid())`
- **đọc**: khi `((user_id <> auth.uid()) AND can_view(user_id, 'health'::text))`
- **đọc**: khi `(user_id = auth.uid())`
- **sửa**: khi `((user_id <> auth.uid()) AND can_edit(user_id, 'profile_edit'::text))`; giá trị ghi phải thoả `((user_id <> auth.uid()) AND can_edit(user_id, 'profile_edit'::text))`
- **sửa**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `health_qa`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `asked_at` | timestamp with time zone | có | `now()` |  |
| `topic` | text | có |  |  |
| `question` | text | có |  |  |
| `answer` | text | có |  |  |
| `level` | text | không |  |  |
| `systolic` | smallint | không |  |  |
| `diastolic` | smallint | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((char_length(answer) <= 600))`
- `CHECK ((level = ANY (ARRAY['low'::text, 'attention'::text, 'high'::text, 'urgent'::text])))`
- `CHECK ((char_length(question) <= 300))`
- `CHECK ((topic = ANY (ARRAY['general'::text, 'trend'::text, 'risk'::text, 'habit'::text, 'other'::text])))`

Chỉ mục thêm:

- `INDEX health_qa_time_idx ON public.health_qa USING btree (asked_at)`
- `INDEX health_qa_user_time_idx ON public.health_qa USING btree (user_id, asked_at DESC)`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **đọc**: khi `(user_id = auth.uid())`
- **đọc**: khi `((user_id <> auth.uid()) AND can_view(user_id, 'vy_history'::text))`

## `link_attempts`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `carer_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `ok` | boolean | có |  |  |
| `at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX link_attempts_idx ON public.link_attempts USING btree (carer_id, at DESC)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `link_codes`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `code_hash` | text | có |  |  |
| `expires_at` | timestamp with time zone | có |  |  |
| `used_at` | timestamp with time zone | không |  |  |
| `used_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX link_codes_hash_idx ON public.link_codes USING btree (code_hash) WHERE (used_at IS NULL)`
- `INDEX link_codes_owner_idx ON public.link_codes USING btree (owner_id, created_at DESC)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `live_users`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `note` | text | có | `''::text` |  |
| `added_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id)`

Ràng buộc:

- `CHECK ((char_length(note) <= 60))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `med_items`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `slot_id` | uuid | có |  | → `med_slots.id`, xoá theo |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `name` | text | có |  |  |
| `strength` | text | không |  |  |
| `qty` | numeric(6,2) | có | `1` |  |
| `unit` | text | có | `'viên'::text` |  |
| `source` | text | có | `'bag'::text` |  |
| `note` | text | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)))`
- `CHECK (((note IS NULL) OR (char_length(note) <= 120)))`
- `CHECK ((qty > (0)::numeric))`
- `CHECK ((source = ANY (ARRAY['bag'::text, 'jar'::text])))`
- `CHECK (((strength IS NULL) OR (char_length(strength) <= 30)))`
- `CHECK ((unit = ANY (ARRAY['viên'::text, 'gói'::text, 'ml'::text, 'đơn vị'::text, 'giọt'::text])))`

Chỉ mục thêm:

- `INDEX med_items_slot_idx ON public.med_items USING btree (slot_id)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'meds_view'::text)`

## `med_plans`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `title` | text | có |  |  |
| `start_date` | date | có | `CURRENT_DATE` |  |
| `end_date` | date | không |  |  |
| `recheck_date` | date | không |  |  |
| `doctor` | text | không |  |  |
| `note` | text | không |  |  |
| `source` | text | có | `'manual'::text` |  |
| `status` | text | có | `'active'::text` |  |
| `created_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((end_date IS NULL) OR (end_date >= start_date)))`
- `CHECK (((doctor IS NULL) OR (char_length(doctor) <= 80)))`
- `CHECK (((note IS NULL) OR (char_length(note) <= 300)))`
- `CHECK ((source = ANY (ARRAY['manual'::text, 'photo'::text])))`
- `CHECK ((status = ANY (ARRAY['active'::text, 'ended'::text])))`
- `CHECK (((char_length(title) >= 1) AND (char_length(title) <= 80)))`

Chỉ mục thêm:

- `INDEX med_plans_owner_idx ON public.med_plans USING btree (owner_id, status)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'meds_view'::text)`

## `med_prn`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `plan_id` | uuid | có |  | → `med_plans.id`, xoá theo |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `name` | text | có |  |  |
| `instruction` | text | không |  |  |
| `max_per_day` | smallint | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((instruction IS NULL) OR (char_length(instruction) <= 200)))`
- `CHECK (((max_per_day IS NULL) OR ((max_per_day >= 1) AND (max_per_day <= 20))))`
- `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 80)))`

Chỉ mục thêm:

- `INDEX med_prn_plan_idx ON public.med_prn USING btree (plan_id)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'meds_view'::text)`

## `med_slots`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `plan_id` | uuid | có |  | → `med_plans.id`, xoá theo |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `label` | text | có |  |  |
| `time_local` | time without time zone | có |  |  |
| `mode` | text | có | `'bag'::text` |  |
| `color` | text | không |  |  |
| `meal_rel` | text | không |  |  |
| `days_of_week` | smallint[] | có | `'{1,2,3,4,5,6,7}'::smallint[]` |  |
| `window_after_min` | smallint | có | `120` |  |
| `bags_remaining` | integer | không |  |  |
| `sort` | smallint | có | `0` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((bags_remaining IS NULL) OR (bags_remaining >= 0)))`
- `CHECK (((color IS NULL) OR (char_length(color) <= 20)))`
- `CHECK (((char_length(label) >= 1) AND (char_length(label) <= 30)))`
- `CHECK (((meal_rel IS NULL) OR (meal_rel = ANY (ARRAY['before_meal'::text, 'after_meal'::text, 'with_meal'::text, 'empty'::text, 'bedtime'::text]))))`
- `CHECK ((mode = ANY (ARRAY['bag'::text, 'list'::text])))`
- `CHECK (((window_after_min >= 15) AND (window_after_min <= 600)))`

Chỉ mục thêm:

- `INDEX med_slots_plan_idx ON public.med_slots USING btree (plan_id)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'meds_view'::text)`

## `media_daily`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `day` | date | có |  |  |
| `topic` | text | có |  |  |
| `seconds` | integer | có | `0` |  |
| `plays` | integer | có | `0` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id, day, topic)`

Ràng buộc:

- `CHECK (((plays >= 0) AND (plays <= 1000)))`
- `CHECK (((seconds >= 0) AND (seconds <= 86400)))`
- `CHECK (((char_length(topic) >= 1) AND (char_length(topic) <= 60)))`

Chỉ mục thêm:

- `INDEX media_daily_day_idx ON public.media_daily USING btree (day)`

Trigger:

- `media_daily_prune → media_daily_prune()`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **thêm**: giá trị ghi phải thoả `(user_id = auth.uid())`
- **đọc**: khi `((user_id = auth.uid()) OR can_view(user_id, 'vy_history'::text))`
- **sửa**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `messages`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `room_id` | uuid | có |  | → `rooms.id`, xoá theo |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `content` | text | có |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `image_path` | text | không |  |  |
| `image_expired_at` | timestamp with time zone | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((char_length(btrim(content)) <= 2000))`
- `CHECK (((char_length(btrim(content)) >= 1) OR (image_path IS NOT NULL) OR (image_expired_at IS NOT NULL)))`
- `CHECK (((image_path IS NULL) OR (starts_with(image_path, ((((room_id)::text \|\| '/'::text) \|\| (user_id)::text) \|\| '/'::text)) AND (char_length(image_path) <= 160))))`

Chỉ mục thêm:

- `INDEX messages_image_expiry_idx ON public.messages USING btree (created_at) WHERE (image_path IS NOT NULL)`
- `INDEX messages_image_user_idx ON public.messages USING btree (user_id, created_at) WHERE (image_path IS NOT NULL)`
- `INDEX messages_room_id_created_at_idx ON public.messages USING btree (room_id, created_at)`

Trigger:

- `messages_image_limit → messages_image_limit()`
- `push_on_message → trg_push_message()`

Quyền (RLS):

- **thêm**: giá trị ghi phải thoả `((user_id = auth.uid()) AND is_room_member(room_id) AND (image_expired_at IS NULL))`
- **đọc**: khi `is_room_member(room_id)`

## `notice_log`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `kind` | text | có |  |  |
| `ref` | text | có | `''::text` |  |
| `day` | date | có |  |  |

Khoá:

- `PRIMARY KEY (owner_id, kind, ref, day)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `ocr_records`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `raw_text` | text | không |  |  |
| `values` | jsonb | không |  |  |
| `image_path` | text | không |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `title` | text | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX ocr_records_user_created_idx ON public.ocr_records USING btree (user_id, created_at DESC)`

Quyền (RLS):

- **tất cả**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `plan_settings`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | smallint | có | `1` |  |
| `pay_note` | text | có | `'Yêu cầu của bạn đang chờ Viegrand duyệt. Gói sẽ bật ngay khi được duyệt.'::text` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((id = 1))`
- `CHECK ((char_length(pay_note) <= 600))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `plans`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `name` | text | có |  |  |
| `price_vnd` | integer | có | `0` |  |
| `days` | integer | có |  |  |
| `active` | boolean | có | `false` |  |
| `sort` | integer | có | `0` |  |
| `note` | text | có | `''::text` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((days >= 1) AND (days <= 3660)))`
- `CHECK (((char_length(name) >= 1) AND (char_length(name) <= 60)))`
- `CHECK ((char_length(note) <= 200))`
- `CHECK (((price_vnd >= 0) AND (price_vnd <= 100000000)))`

Quyền (RLS):

- **đọc**: khi `(active AND (price_vnd > 0))`

## `preview_testers`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id)`

Quyền (RLS):

- **đọc**: khi `(user_id = auth.uid())`

## `profile_phones`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `phone` | text | có |  |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id)`

Ràng buộc:

- `CHECK ((phone ~ '^\+?[0-9]{8,15}$'::text))`

Trigger:

- `profile_phones_touch → profile_phones_touch()`

Quyền (RLS):

- **xoá**: khi `(user_id = auth.uid())`
- **thêm**: giá trị ghi phải thoả `(user_id = auth.uid())`
- **đọc**: khi `((user_id = auth.uid()) OR (EXISTS ( SELECT 1 FROM family_links l WHERE ((l.status = 'active'::text) AND (((l.owner_id = auth.uid()) AND (l.carer_id = profile_phones.user_id)) OR ((l.carer_id = auth.uid()) AND (l.owner_id = profile_phones.user_id)))))))`
- **sửa**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `profiles`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `username` | text | không |  |  |
| `display_name` | text | không |  |  |
| `avatar_url` | text | không |  |  |
| `last_seen_at` | timestamp with time zone | không |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `timezone` | text | có | `'Asia/Ho_Chi_Minh'::text` |  |
| `role` | text | không |  |  |

Khoá:

- `UNIQUE (username)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((role = ANY (ARRAY['elder'::text, 'family'::text])))`
- `CHECK ((username ~ '^[a-z0-9_]{3,20}$'::text))`

Quyền (RLS):

- **đọc**: khi `true`
- **sửa**: khi `(id = auth.uid())`; giá trị ghi phải thoả `(id = auth.uid())`

## `provider_keys`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `provider` | text | có |  |  |
| `label` | text | có | `''::text` |  |
| `api_key` | text | có |  |  |
| `fingerprint` | text | có |  |  |
| `enabled` | boolean | có | `true` |  |
| `status` | text | có | `'ok'::text` |  |
| `last_error` | text | không |  |  |
| `cooldown_until` | timestamp with time zone | không |  |  |
| `created_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `UNIQUE (provider, api_key)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((char_length(api_key) >= 8) AND (char_length(api_key) <= 900)))`
- `CHECK ((char_length(label) <= 60))`
- `CHECK ((provider = ANY (ARRAY['deepseek'::text, 'elevenlabs'::text, 'groq'::text, 'gemini'::text, 'openai'::text])))`
- `CHECK ((status = ANY (ARRAY['ok'::text, 'invalid'::text, 'exhausted'::text])))`

Chỉ mục thêm:

- `UNIQUE INDEX provider_keys_provider_fp_uniq ON public.provider_keys USING btree (provider, fingerprint)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `push_prefs`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `messages` | boolean | có | `true` |  |
| `updates` | boolean | có | `true` |  |
| `show_text` | boolean | có | `false` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |
| `family_alerts` | boolean | có | `true` |  |
| `dose_alerts` | boolean | có | `true` |  |
| `digest` | boolean | có | `false` |  |
| `quiet_start` | time without time zone | không |  |  |
| `quiet_end` | time without time zone | không |  |  |

Khoá:

- `PRIMARY KEY (user_id)`

Quyền (RLS):

- **tất cả**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `room_members`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `room_id` | uuid | có |  | → `rooms.id`, xoá theo |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |

Khoá:

- `PRIMARY KEY (room_id, user_id)`

Chỉ mục thêm:

- `INDEX room_members_user_idx ON public.room_members USING btree (user_id)`

Quyền (RLS):

- **thêm**: giá trị ghi phải thoả `((user_id = auth.uid()) AND (EXISTS ( SELECT 1 FROM rooms r WHERE ((r.id = room_members.room_id) AND (r.created_by = auth.uid())))))`
- **đọc**: khi `((user_id = auth.uid()) OR is_room_member(room_id))`

## `rooms`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `name` | text | có |  |  |
| `created_by` | uuid | có |  | → `auth.users.id`, xoá theo |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `type` | text | có | `'group'::text` |  |
| `direct_key` | text | không |  |  |

Khoá:

- `UNIQUE (direct_key)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 50)))`
- `CHECK ((type = ANY (ARRAY['group'::text, 'direct'::text])))`

Quyền (RLS):

- **thêm**: giá trị ghi phải thoả `((created_by = auth.uid()) AND (type = 'group'::text) AND (direct_key IS NULL))`
- **đọc**: khi `(is_room_member(id) OR (created_by = auth.uid()))`

## `sos_events`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `owner_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `lat` | double precision | không |  |  |
| `lng` | double precision | không |  |  |
| `status` | text | có | `'open'::text` |  |
| `handled_by` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `handled_at` | timestamp with time zone | không |  |  |
| `cancelled` | boolean | có | `false` |  |
| `escalation` | smallint | có | `0` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((status = ANY (ARRAY['open'::text, 'handled'::text])))`

Chỉ mục thêm:

- `INDEX sos_events_owner_idx ON public.sos_events USING btree (owner_id, created_at DESC)`

Quyền (RLS):

- **đọc**: khi `can_view(owner_id, 'alerts'::text)`

## `subscriptions`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | uuid | có | `gen_random_uuid()` |  |
| `payer_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `plan_id` | uuid | không |  | → `plans.id`, xoá thì để trống |
| `plan_name` | text | có |  |  |
| `price_vnd` | integer | có |  |  |
| `days` | integer | có |  |  |
| `order_code` | text | có |  |  |
| `status` | text | có | `'pending'::text` |  |
| `admin_note` | text | có | `''::text` |  |
| `created_at` | timestamp with time zone | có | `now()` |  |
| `confirmed_at` | timestamp with time zone | không |  |  |
| `expires_at` | timestamp with time zone | không |  |  |

Khoá:

- `UNIQUE (order_code)`
- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((char_length(admin_note) <= 200))`
- `CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'expired'::text, 'cancelled'::text])))`

Chỉ mục thêm:

- `INDEX subscriptions_payer_idx ON public.subscriptions USING btree (payer_id, created_at DESC)`
- `INDEX subscriptions_status_idx ON public.subscriptions USING btree (status, created_at DESC)`

Quyền (RLS):

- **đọc**: khi `(payer_id = auth.uid())`

## `voice_aliases`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `alias_norm` | text | có |  |  |
| `contact_id` | text | có |  |  |
| `uses` | integer | có | `1` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id, alias_norm)`

Ràng buộc:

- `CHECK ((alias_norm ~ '^[a-z0-9 ]{1,40}$'::text))`
- `CHECK ((char_length(contact_id) <= 80))`

Quyền (RLS):

- **tất cả**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `voice_policy`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | integer | có | `1` |  |
| `voice_enabled` | boolean | có | `true` |  |
| `eleven_enabled` | boolean | có | `true` |  |
| `eleven_calls_per_day` | integer | có | `3` |  |
| `eleven_chars_per_day` | integer | có | `240` |  |
| `eleven_calls_per_min` | integer | có | `2` |  |
| `eleven_max_chars` | integer | có | `80` |  |
| `eleven_global_chars_per_day` | integer | có | `8000` |  |
| `vip_multiplier` | integer | có | `3` |  |
| `deepseek_model` | text | có | `'deepseek-flash'::text` |  |
| `eleven_voice_id` | text | có | `'EXAVITQu4vr4xnSDxMaL'::text` |  |
| `eleven_model` | text | có | `'eleven_flash_v2_5'::text` |  |
| `turns_per_min` | integer | có | `10` |  |
| `turns_per_day` | integer | có | `150` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |
| `live_enabled` | boolean | có | `false` |  |

Khoá:

- `PRIMARY KEY (id)`

Ràng buộc:

- `CHECK ((id = 1))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `voice_prefs`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có | `auth.uid()` | → `auth.users.id`, xoá theo |
| `honorific` | text | có | `'bác'::text` |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |
| `speak_advice` | boolean | có | `true` |  |

Khoá:

- `PRIMARY KEY (user_id)`

Ràng buộc:

- `CHECK ((honorific = ANY (ARRAY['bác'::text, 'cô'::text, 'chú'::text, 'ông'::text, 'bà'::text, 'anh'::text, 'chị'::text])))`

Quyền (RLS):

- **tất cả**: khi `(user_id = auth.uid())`; giá trị ghi phải thoả `(user_id = auth.uid())`

## `voice_tiers`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `tier` | text | có |  |  |
| `updated_at` | timestamp with time zone | có | `now()` |  |

Khoá:

- `PRIMARY KEY (user_id)`

Ràng buộc:

- `CHECK ((tier = ANY (ARRAY['normal'::text, 'vip'::text, 'off'::text])))`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `voice_tts_log`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `user_id` | uuid | không |  | → `auth.users.id`, xoá thì để trống |
| `ts` | timestamp with time zone | có | `now()` |  |
| `mode` | text | có |  |  |
| `reason` | text | không |  |  |
| `chars` | integer | có | `0` |  |
| `key_fp` | text | không |  |  |
| `ms` | integer | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX voice_tts_log_ts_idx ON public.voice_tts_log USING btree (ts DESC)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.

## `voice_turns`

| Cột | Kiểu | Bắt buộc | Mặc định | Liên kết |
|---|---|---|---|---|
| `id` | bigint | có | tự tăng |  |
| `user_id` | uuid | có |  | → `auth.users.id`, xoá theo |
| `session_id` | text | có |  |  |
| `turn_no` | integer | có | `0` |  |
| `ts` | timestamp with time zone | có | `now()` |  |
| `intent` | text | không |  |  |
| `action` | text | không |  |  |
| `outcome` | text | không |  |  |
| `stt_provider` | text | không |  |  |
| `nlu_provider` | text | không |  |  |
| `tts_mode` | text | không |  |  |
| `stt_ms` | integer | không |  |  |
| `nlu_ms` | integer | không |  |  |
| `total_ms` | integer | không |  |  |
| `audio_ms` | integer | không |  |  |
| `tokens_in` | integer | không |  |  |
| `tokens_out` | integer | không |  |  |
| `stt_conf` | real | không |  |  |
| `fallbacks` | integer | có | `0` |  |
| `error` | text | không |  |  |

Khoá:

- `PRIMARY KEY (id)`

Chỉ mục thêm:

- `INDEX voice_turns_ts_idx ON public.voice_turns USING btree (ts DESC)`
- `INDEX voice_turns_user_idx ON public.voice_turns USING btree (user_id, ts DESC)`

Quyền: 🔒 không có chính sách, app không truy cập trực tiếp.
