// Phần thuần của /api/understand: đọc yêu cầu, soạn lời nhắc cho model và LỌC câu trả lời của model.
// Model chỉ đề xuất: mọi thứ không có trong danh mục đều bị bỏ trước khi tới điện thoại.
import { FOLLOWS, SKILLS, isSkill, type SkillId } from './skills.js';
import type { Msg } from '../voice/providers.js';

export type Lang = 'vi' | 'en' | 'zh-Hant';

export type UnderstandInput = {
  text: string;
  lang: Lang;
  now: string; // ISO có múi giờ của người dùng
  openSkill: SkillId | null;
  hasOpenDocument: boolean;
};

export type Reply =
  | {
      v: 1;
      kind: 'task';
      skill: SkillId;
      delegated: string[];
      reserved: string[];
      slots: Record<string, string>;
      at: string | null;
      /** Chỉ có khi người dùng nhờ chỉ cách làm: 1 gợi ý lời, 2 khoanh nút. */
      help?: 1 | 2;
      /** Giờ nói chưa rõ sáng hay tối: hai giờ để người dùng chọn (lúc đó không có `new_time`). */
      time_choices?: string[];
      /** Câu trỏ vào thứ đang mở ("cái đó"): điện thoại tự biết đó là tờ nào. */
      points_at_open?: true;
    }
  | { v: 1; kind: 'chat' | 'unsupported'; say: string };

/** Model trả thứ không đọc được. Coi như không trả lời (503). */
export class BadModelReply extends Error {
  constructor() {
    super('bad_model_reply');
  }
}

/** Model hiểu câu. Model nhỏ (20b) hay coi "chỉ tôi cách" là chuyện phiếm và bỏ sót tên người (thử 31/12/2026). */
export const understandModel = () => process.env.UNDERSTAND_MODEL || 'openai/gpt-oss-120b';

const MAX_TEXT = 500;
const MAX_SAY = 300;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

export function parseRequest(body: Record<string, unknown> | null): UnderstandInput | null {
  if (!body || body.v !== 1) return null;
  const { text, lang, now } = body;
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT) return null;
  if (lang !== 'vi' && lang !== 'en' && lang !== 'zh-Hant') return null;
  if (typeof now !== 'string' || !ISO.test(now) || Number.isNaN(Date.parse(now))) return null;
  const ctx = obj(body.context) ?? {};
  return {
    text: text.trim(),
    lang,
    now,
    openSkill: isSkill(ctx.open_skill) ? ctx.open_skill : null,
    hasOpenDocument: ctx.has_open_document === true,
  };
}

// ---------- Lời nhắc cho model ----------

const SYSTEM = `You turn one sentence spoken by an older adult into a plan for their phone assistant "Vy". Reply with ONE JSON object, nothing else.

{"kind":"task","skill":"...","delegated":[],"reserved":[],"slots":{},"at":null}
or {"kind":"chat","say":"..."}  (small talk or a feeling, no action wanted)
or {"kind":"unsupported","say":"..."}  (they want something done that no skill below covers)

SKILLS (steps in order; slots)
video_call (video AND ordinary phone calls): open_contacts, focus_search (tap the search box), search (look up the name), select (pick the person), choose_mode (voice or video), call (press call). slots: name, mode
send_message: find (look up the recipient), send. slots: name, content
move_once: move ONE occurrence of an existing reminder to another time. steps: find, move. slots: title, date, new_time
document_to_calendar: find a saved document, open, read its date and time, save to calendar. steps: find, open, read, save. slots: query, title

WHO DOES EACH STEP
"choose_mode" has the same owner as "call".
delegated = steps the person asked Vy to do. reserved = steps the person said they will do themselves or want to learn. A step they did not clearly assign goes in NEITHER list. Never guess.
- Asking for the whole result delegates every step: "gọi video cho Lan", "call Lan", "打俾阿明".
- "Tìm Lan giúp tôi" -> delegated open_contacts, focus_search, search.
- "Mở danh bạ, để tôi tự tìm Lan" -> delegated open_contacts; reserved search, select, choose_mode, call.
- "Tìm Lan giúp tôi, để tôi tự gọi" -> delegated open_contacts, focus_search, search, select; reserved choose_mode, call.
- "Chỉ tôi cách gọi video cho Lan" (teach me) -> delegated none; reserved all steps.

SLOTS
- name and content: copy the person's own words exactly as they appear in the sentence. Never translate, rephrase, correct or add words. Omit a slot you do not have.
- mode: "video" or "voice", ONLY when the sentence clearly says which kind of call ("gọi video", "muốn thấy mặt", "視像" = video; "gọi điện", "gọi thường", "phone Tom", "打電話" = voice). A plain "gọi cho Lan", "call Lan" or "打俾阿明" has NO mode. Never guess it.
- date: YYYY-MM-DD. new_time: HH:mm, 24 hour. Resolve "today", "tonight", "tomorrow" from "now".
- query: words that describe the document, copied from the sentence. title: the reminder or event name in the person's own words, only if they said one.
- at: only when they want Vy to do the task LATER ("8 giờ tối nhắn cho Lan..."): ISO 8601 with the same offset as "now". Otherwise null. The new time of a reminder is new_time, not at.

HELP
- "help": only when they ask to be shown or taught how ("chỉ tôi cách…", "show me how", "教我"): 2 = point at the button, 1 = they only want a spoken hint or reminder. The steps they will do themselves go in "reserved". Otherwise leave "help" out.

A TASK IS ALREADY OPEN (open_skill is not null)
- If the sentence changes that task, answer kind "task" with skill = open_skill, and put in delegated, reserved and slots ONLY what this sentence changes.
- "để tôi tự bấm gọi" -> reserved ["call"]. "không, gọi Mai" -> slots {"name":"Mai"}, delegated [] and reserved []. "gọi video" or "gọi thường thôi" -> slots {"mode":...}, delegated [] and reserved [].

EXAMPLES (copy the shape, not the names)
- "gọi cho Hoa" -> {"kind":"task","skill":"video_call","delegated":["open_contacts","focus_search","search","select","choose_mode","call"],"reserved":[],"slots":{"name":"Hoa"},"at":null}
- "gọi điện cho Hoa" / "phone John" / "打電話俾阿強" -> the same, and slots also has "mode":"voice".
- "Show me how to call John" / "Dạy tôi gọi cho Hoa" / "教我點打俾阿強" -> {"kind":"task","skill":"video_call","delegated":[],"reserved":["open_contacts","focus_search","search","select","choose_mode","call"],"slots":{"name":"..."},"at":null,"help":2}. Asking how to do something a skill covers is a task, NEVER chat.
- "幫我搵阿強，我自己撳打電話" -> delegated open_contacts, focus_search, search, select; reserved choose_mode, call.
- Whenever the sentence names a person, slots.name MUST be there.
- has_open_document true and "set a reminder from this one" / "đặt lịch theo cái đó" / "幫我跟呢張提醒我" -> {"kind":"task","skill":"document_to_calendar","delegated":["find","open","read","save"],"reserved":[],"slots":{},"at":null}

LIMITS
- Paying, buying, changing medicine doses, diagnosis, opening unknown links: unsupported.
- "say": one short friendly sentence in the language given in "lang" (vi = Vietnamese, en = English, zh-Hant = Traditional Chinese). Never claim that anything was called, sent, saved or changed. Vy is an assistant: never claim to have feelings, memories or family. If someone is hurt or in danger, tell them to press the SOS button now.`;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function buildMessages(i: UnderstandInput): Msg[] {
  // Thứ trong tuần theo ngày của người dùng (phần đầu chuỗi), không theo giờ máy chủ.
  const weekday = WEEKDAYS[new Date(`${i.now.slice(0, 10)}T00:00:00Z`).getUTCDay()];
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content: JSON.stringify({
        lang: i.lang,
        now: i.now,
        weekday,
        open_skill: i.openSkill,
        has_open_document: i.hasOpenDocument,
        sentence: i.text,
      }),
    },
  ];
}

// ---------- Lọc câu trả lời ----------

const CANNED: Record<Lang, { chat: string; unsupported: string; badTime: string }> = {
  vi: {
    chat: 'Vy đang nghe đây ạ.',
    unsupported: 'Việc này Vy chưa làm được.',
    badTime: 'Vy chưa rõ giờ cần làm. Nói lại giờ giúp Vy nhé.',
  },
  en: {
    chat: "I'm listening.",
    unsupported: "I can't do that yet.",
    badTime: "I didn't get the time. Could you say it again?",
  },
  'zh-Hant': {
    chat: '我聽住。',
    unsupported: '這件事我暫時做不到。',
    badTime: '我未聽清楚時間，請再講一次。',
  },
};

/** Bỏ dấu câu và khoảng trắng thừa; `fold` thì bỏ luôn dấu thanh. */
function flat(s: string, fold: boolean): string {
  let t = s.toLowerCase().normalize(fold ? 'NFD' : 'NFC');
  if (fold) t = t.replace(/\p{M}/gu, '').replace(/đ/g, 'd');
  return t.replace(/[\p{P}\p{S}\s]+/gu, ' ').trim();
}

/** Model có chép đúng lời người dùng không. Tên hay nội dung model tự nghĩ ra thì bỏ, điện thoại sẽ hỏi lại. */
function said(value: string, text: string, fold: boolean): boolean {
  const v = flat(value, fold);
  return v !== '' && flat(text, fold).includes(v);
}

function realDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

const MAX_SLOT: Record<string, number> = { name: 80, content: 500, title: 80, query: 120 };

// Kiểu gọi chỉ được nhận khi câu có chữ nói ra kiểu đó. Model hay đoán "video" cho "gọi cho Lan"; bỏ đi thì
// điện thoại hỏi một câu, còn để nguyên thì gọi nhầm kiểu.
const MODE_CUE: Record<string, RegExp> = {
  video: /video|facetime|\bface\b|thấy mặt|nhìn mặt|xem mặt|thấy hình|nhìn thấy|視像|視訊|視頻|视频|見面|见面|見到|睇到|看到|個樣|樣子|样子/i,
  voice: /gọi điện|thoại|gọi thường|\bphone\b|\bvoice\b|\baudio\b|\bregular\b|\bnormal\b|\bring\b|電話|电话|語音|语音|普通/i,
};

// ---------- Không đoán giờ, ngày ----------
// Model hay tự điền "hôm nay" hay giờ tối cho câu không nói. Bỏ đi thì điện thoại hỏi một câu.

/** Câu có nói ngày nào không. `mai` viết thường là ngày mai, "Mai" viết hoa là tên người. */
function saidDay(text: string): boolean {
  const t = text.normalize('NFC');
  const vi = flat(t, true);
  return (
    /\b(hom|toi|sang|trua|chieu|dem) (nay|mai)\b|\bngay (mai|mot|kia|\d)|\bhom (mot|kia)\b|\bthu ([2-7]|hai|ba|tu|nam|sau|bay)\b|\bchu nhat\b/.test(vi) ||
    /(?<![\p{L}])mai(?![\p{L}])/u.test(t) ||
    /\b(today|tonight|tomorrow|this (morning|afternoon|evening)|(mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}(st|nd|rd|th)|january|february|march|april|june|july|august|september|october|november|december)\b/i.test(t) ||
    /\d{1,2}\s*\/\s*\d{1,2}/.test(t) ||
    /今天|今日|今晚|今朝|今早|明天|明日|明早|明晚|聽日|听日|聽朝|聽晚|後天|后天|後日|星期|禮拜|礼拜|週[一二三四五六日]|周[一二三四五六日]|[0-9一二三四五六七八九十]+(月|號|号)/.test(t)
  );
}

/** Câu có nói buổi (sáng, chiều, tối, am, pm...) đi với giờ không. "thuốc sáng" là tên, không phải buổi. */
function saidPartOfDay(text: string): boolean {
  const t = text.normalize('NFC').toLowerCase();
  return (
    /(giờ|\d\s*h|\d)\s*(rưỡi\s*|\d{1,2}\s*(phút\s*)?)?(sáng|trưa|chiều|tối|đêm)/u.test(t) ||
    /(sáng|trưa|chiều|tối|đêm) (nay|mai)|buổi (sáng|trưa|chiều|tối)/u.test(t) ||
    /(\bgio|\d\s*h?)\s*(ruoi\s*)?(sang|trua|chieu|toi|dem)\b/.test(t) ||
    /\d\s*(a\.?m\.?|p\.?m\.?)(?![a-z])|\b(morning|afternoon|evening|tonight|at night|noon|midnight)\b/.test(t) ||
    /上午|早上|朝早|下午|下晝|下昼|晚上|夜晚|今晚|明晚|聽晚|中午|凌晨|今朝|明早|聽朝|[朝晚][0-9一二三四五六七八九十兩两]/.test(t)
  );
}

/** Giờ model đưa ra có thật sự rõ sáng hay tối không; không rõ thì trả hai giờ để chọn. */
function timeChoices(hhmm: string, text: string): string[] | null {
  const h = Number(hhmm.slice(0, 2));
  const min = hhmm.slice(3);
  // "20 giờ", "20:00": đã là giờ 24.
  if (h > 12 && new RegExp(`(?<!\\d)${h}(?!\\d)`).test(text)) return null;
  if (saidPartOfDay(text)) return null;
  const at = (x: number) => `${String(x).padStart(2, '0')}:${min}`;
  const h12 = h % 12 || 12;
  return h12 === 12 ? [at(12), at(0)] : [at(h12), at(h12 + 12)];
}

const POINTING =
  /(cái|phiếu|giấy|tờ) (đó|này|vừa mở)|\b(cai|phieu|giay|to) (do|nay|vua mo)\b|\b(this|that) (one|slip|paper|letter|note|appointment)\b|呢張|這張|嗰張|这张|那张|那張|呢個|這個|这个/iu;

const TITLE_FILLER = /^(?:(?:hôm nay|ngày mai|giờ|lời nhắc|lịch nhắc|nhắc|việc|cái|my|the)\s+)+/iu;

const TITLE_TAIL = /(\s+reminder|\s*提醒)$/iu;

function slot(key: string, raw: unknown, text: string): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim();
  if (!v) return null;
  if (key === 'mode') return Object.hasOwn(MODE_CUE, v) && MODE_CUE[v].test(text.normalize('NFC')) ? v : null;
  if (key === 'date') return realDate(v) ? v : null;
  if (key === 'new_time') {
    const m = /^(\d{1,2}):(\d{2})$/.exec(v);
    return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null;
  }
  if (v.length > (MAX_SLOT[key] ?? 0)) return null;
  // Tên so bỏ dấu (điện thoại cũng tìm bỏ dấu). Nội dung tin nhắn phải đúng từng chữ, kể cả dấu.
  if (key === 'name') return said(v, text, true) ? v : null;
  if (key === 'content') return said(v, text, false) ? v : null;
  if (key === 'title') {
    // Tên lời nhắc, tên lịch là lời người dùng. Bỏ chữ đệm đầu câu: điện thoại tìm lời nhắc phải khớp từng chữ.
    const name = v.replace(TITLE_FILLER, '').replace(TITLE_TAIL, '').trim();
    return name && said(name, text, true) ? name : null;
  }
  return v;
}

/** Giờ hẹn hợp lệ và ở tương lai, hoặc null nếu sai. Thiếu múi giờ thì lấy của người dùng. */
function futureTime(raw: unknown, now: string): string | null {
  if (typeof raw !== 'string') return null;
  let v = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) v += /(Z|[+-]\d{2}:\d{2})$/.exec(now)![1];
  if (!ISO.test(v) || !realDate(v.slice(0, 10))) return null;
  const ahead = Date.parse(v) - Date.parse(now);
  return ahead > -60_000 && ahead < 366 * 86_400_000 ? v : null;
}

/** Chỉ giữ bước có thật của kỹ năng, theo đúng thứ tự, không trùng. */
function steps(all: readonly string[], raw: unknown): string[] {
  const got = new Set(Array.isArray(raw) ? raw : []);
  return all.filter((s) => got.has(s));
}

/** `raw` là JSON model trả về. Ném [BadModelReply] nếu không phải khuôn nào cả. */
export function toReply(raw: unknown, input: UnderstandInput): Reply {
  const o = obj(raw);
  const canned = CANNED[input.lang];
  const say = (fallback: string): string => {
    const s = typeof o?.say === 'string' ? o.say.replace(/\s+/g, ' ').trim() : '';
    return s && s.length <= MAX_SAY ? s : fallback;
  };
  if (o?.kind === 'chat') return { v: 1, kind: 'chat', say: say(canned.chat) };
  if (o?.kind === 'unsupported') return { v: 1, kind: 'unsupported', say: say(canned.unsupported) };
  if (o?.kind !== 'task') throw new BadModelReply();

  const id = o.skill;
  if (!isSkill(id)) return { v: 1, kind: 'unsupported', say: canned.unsupported };
  const skill = SKILLS[id];

  // Có giờ hẹn mà đọc không được thì KHÔNG được bỏ giờ đi: bỏ là làm ngay một việc người ta muốn để sau.
  let at: string | null = null;
  if (o.at !== undefined && o.at !== null && o.at !== '' && o.at !== 'null') {
    at = futureTime(o.at, input.now);
    if (!at) return { v: 1, kind: 'unsupported', say: canned.badTime };
  }

  let reserved = steps(skill.steps, o.reserved);
  // Vừa giao vừa giữ là mâu thuẫn: phần giữ thắng (giống lõi).
  let delegated = steps(skill.steps, o.delegated).filter((s) => !reserved.includes(s));

  // Bước đi kèm không được nói riêng thì tính theo bước chính khi xét "còn bước nào chưa có người làm".
  const follows = FOLLOWS[id] ?? {};
  const covers = (list: string[], s: string) => list.includes(s) || (s in follows && list.includes(follows[s]));

  // Đã nhờ chỉ cách làm thì phải có bước người dùng tự làm. Model quên thì giữ lại phần chưa giao;
  // model giao hết mà vẫn đòi chỉ thì tin lời nhờ chỉ: làm ít đi luôn an toàn hơn làm thay.
  const help = o.help === 1 || o.help === 2 ? o.help : undefined;
  if (help && reserved.length === 0) {
    reserved = skill.steps.filter((s) => !covers(delegated, s));
    if (reserved.length === 0) [reserved, delegated] = [[...skill.steps], []];
  }

  const given = obj(o.slots) ?? {};
  const slots: Record<string, string> = {};
  for (const key of skill.slots) {
    const v = slot(key, given[key], input.text);
    if (v !== null) slots[key] = v;
  }
  // Đang sửa việc đang mở ("không, gọi Mai"): "giao hết" ở đây chỉ là model đọc lại chữ "gọi". Để nguyên thì
  // app sẽ giao luôn cả bước người dùng đã giữ từ trước.
  if (input.openSkill === id && Object.keys(slots).length > 0 && skill.steps.every((s) => covers(delegated, s))) delegated = [];

  let time_choices: string[] | null = null;
  if (id === 'move_once') {
    if (slots.date && !saidDay(input.text)) delete slots.date;
    if (slots.new_time) {
      time_choices = timeChoices(slots.new_time, input.text);
      if (time_choices) delete slots.new_time;
    }
  }
  const pointing = id === 'document_to_calendar' && POINTING.test(input.text.normalize('NFC'));

  return {
    v: 1,
    kind: 'task',
    skill: id,
    delegated,
    reserved,
    slots,
    at,
    ...(help ? { help } : {}),
    ...(time_choices ? { time_choices } : {}),
    ...(pointing ? { points_at_open: true as const } : {}),
  };
}
