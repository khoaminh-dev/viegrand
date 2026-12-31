// Danh mục kỹ năng phía máy chủ. PHẢI khớp packages/vy_core/lib/src/skills.dart (có test so sánh trong
// _tests/understand.test.ts). `slots` ở đây là các ô máy chủ được phép trả: thiếu `contact_id` và
// `attachment` so với bản Dart vì điện thoại tự tìm (GIAO_KEO mục 4).

export const SKILLS = {
  // Cả gọi thường; `mode` là 'voice' hoặc 'video'.
  video_call: {
    steps: ['open_contacts', 'focus_search', 'search', 'select', 'choose_mode', 'call'],
    slots: ['name', 'mode'],
  },
  send_message: { steps: ['find', 'send'], slots: ['name', 'content'] },
  move_once: { steps: ['find', 'move'], slots: ['title', 'date', 'new_time'] },
  document_to_calendar: { steps: ['find', 'open', 'read', 'save'], slots: ['query', 'title'] },
} as const satisfies Record<string, { steps: readonly string[]; slots: readonly string[] }>;

export type SkillId = keyof typeof SKILLS;

/** Bước đi kèm: không được nói riêng ai làm thì lõi cho theo người làm bước chính. */
export const FOLLOWS: Partial<Record<SkillId, Record<string, string>>> = { video_call: { choose_mode: 'call' } };

export const PHONE_ONLY_SLOTS = ['contact_id', 'attachment', 'file_id'] as const;

export const isSkill = (v: unknown): v is SkillId => typeof v === 'string' && Object.hasOwn(SKILLS, v);
