// /api/understand chạy trọn đường thật (đăng nhập, giới hạn, khoá Groq, lọc) với MODEL GIẢ đặt ở tầng fetch,
// nên không gọi mạng và không tốn tiền. Bộ câu nằm ở fixtures/understand_cases.json.
// Lưu ý: bộ này chỉ kiểm máy chủ lọc đúng. Model thật hiểu đúng tới đâu thì chạy _tests/understand_llm.ts.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import router from '../[op].ts';
import { FOLLOWS, PHONE_ONLY_SLOTS, SKILLS } from '../_lib/understand/skills.ts';
import { invalidateKeyCache } from '../_lib/voice/keys.ts';

type Case = { id: string; lang: string; text: string; context?: Record<string, unknown>; model: unknown; expect: unknown };
const fx = JSON.parse(readFileSync(new URL('./fixtures/understand_cases.json', import.meta.url), 'utf8')) as {
  now: string;
  cases: Case[];
};

process.env.SUPABASE_URL = 'https://example.supabase.test';
process.env.SUPABASE_ANON_KEY = 'anon';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_fake';

// Thế giới giả
let modelSays: string | number = '{}'; // chuỗi = nội dung model trả; số = mã lỗi HTTP
let allowed = true;
let asked: string[] = []; // thân yêu cầu gửi tới "model"
let keyNo = 0;

const reply = (status: number, data: unknown) =>
  ({ ok: status < 300, status, headers: new Headers(), json: async () => data, text: async () => '' }) as unknown as Response;

globalThis.fetch = (async (url: string, init?: { body?: string; headers?: Record<string, string> }) => {
  const u = String(url);
  if (u.endsWith('/auth/v1/user')) return init?.headers?.Authorization === 'Bearer tot' ? reply(200, { id: 'u1' }) : reply(401, {});
  if (u.endsWith('/rpc/consume_rate')) return reply(200, allowed);
  if (u.includes('/rest/v1/provider_keys')) return reply(200, []);
  if (u.startsWith('https://api.groq.com/')) {
    asked.push(init?.body ?? '');
    return typeof modelSays === 'number'
      ? reply(modelSays, {})
      : reply(200, { choices: [{ message: { content: modelSays } }] });
  }
  throw new Error(`fetch không mong đợi: ${u}`);
}) as typeof fetch;

beforeEach(() => {
  modelSays = '{}';
  allowed = true;
  asked = [];
  // Khoá mới mỗi ca: khoá bị cho "nghỉ" ở ca lỗi không ảnh hưởng ca sau.
  process.env.GROQ_KEYS = `gia-${++keyNo}`;
  invalidateKeyCache();
});

async function call(body: unknown, token = 'tot', method = 'POST') {
  const out: { status: number; body: any } = { status: 0, body: null };
  const res = {
    status(c: number) {
      out.status = c;
      return res;
    },
    json(b: unknown) {
      out.body = b;
      return res;
    },
    end() {
      return res;
    },
  };
  await router(
    { method, query: { op: 'understand' }, headers: token ? { authorization: `Bearer ${token}` } : {}, body } as never,
    res as never,
  );
  return out;
}

const ask = (text: string, lang = 'vi', more: Record<string, unknown> = {}) => ({
  v: 1,
  text,
  lang,
  now: fx.now,
  context: { open_skill: null, has_open_document: false },
  ...more,
});

for (const c of fx.cases) {
  test(`câu thử ${c.id}: ${c.text}`, async () => {
    modelSays = JSON.stringify(c.model);
    const r = await call(ask(c.text, c.lang, c.context ? { context: c.context } : {}));
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, c.expect);
  });
}

test('help chỉ nhận 1 hoặc 2, còn lại thì không có trường này', async () => {
  for (const help of [0, 3, '2', true, null]) {
    modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: ['call'], slots: {}, help });
    const r = await call(ask('gọi video cho Lan'));
    assert.equal('help' in r.body, false, String(help));
    assert.deepEqual(r.body.delegated, ['call']);
  }
});

test('nhờ chỉ cách mà model giao hết: không làm thay', async () => {
  const all = [...SKILLS.video_call.steps];
  modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: all, slots: {}, help: 2 });
  const r = await call(ask('chỉ tôi cách gọi video'));
  assert.deepEqual([r.body.delegated, r.body.reserved, r.body.help], [[], all, 2]);
});

test('đang có việc mở mà model đọc "gọi Mai" thành giao hết: chỉ đổi tên, không giao thêm', async () => {
  const all = [...SKILLS.video_call.steps];
  modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: all, slots: { name: 'Mai' } });
  let r = await call(ask('không, gọi Mai', 'vi', { context: { open_skill: 'video_call' } }));
  assert.deepEqual([r.body.delegated, r.body.slots], [[], { name: 'Mai' }]);
  // Không có việc mở, hoặc đang mở việc khác, thì vẫn là giao cả việc.
  for (const open_skill of [null, 'send_message']) {
    r = await call(ask('gọi Mai', 'vi', { context: { open_skill } }));
    assert.deepEqual(r.body.delegated, all);
  }
});

test('bộ câu thử đủ ba tiếng', () => {
  for (const lang of ['vi', 'en', 'zh-Hant']) assert.ok(fx.cases.filter((c) => c.lang === lang).length >= 4, lang);
});

test('chỉ gửi cho model câu nói, giờ, tiếng và ngữ cảnh tối thiểu', async () => {
  modelSays = '{"kind":"chat","say":"ạ"}';
  await call(ask('chào', 'vi', { contacts: ['Mai 0900'], user_id: 'u9', context: { open_skill: 'la', secret: 'x' } }));
  const sent = JSON.parse(JSON.parse(asked[0]).messages[1].content);
  assert.deepEqual(sent, {
    lang: 'vi',
    now: fx.now,
    weekday: 'Wednesday',
    open_skill: null,
    has_open_document: false,
    sentence: 'chào',
  });
});

test('chưa đăng nhập: 401, không gọi model', async () => {
  for (const token of ['', 'gia_mao']) {
    const r = await call(ask('gọi video cho Lan'), token);
    assert.equal(r.status, 401);
    assert.equal(typeof r.body.error, 'string');
  }
  assert.equal(asked.length, 0);
});

test('quá giới hạn: 429, không gọi model', async () => {
  allowed = false;
  const r = await call(ask('gọi video cho Lan'));
  assert.deepEqual([r.status, r.body], [429, { error: 'rate_limited' }]);
  assert.equal(asked.length, 0);
});

test('yêu cầu sai khuôn: 400; sai phương thức: 405', async () => {
  const bad = [
    null,
    'không phải JSON',
    ask(''),
    ask('x'.repeat(501)),
    ask('chào', 'fr'),
    ask('chào', 'vi', { v: 2 }),
    ask('chào', 'vi', { now: '2026-12-30 09:00' }),
    ask('chào', 'vi', { now: '2026-12-30T09:00:00' }),
  ];
  for (const b of bad) assert.equal((await call(b)).status, 400, JSON.stringify(b));
  assert.equal((await call(ask('chào'), 'tot', 'GET')).status, 405);
  assert.equal(asked.length, 0);
});

test('model lỗi hoặc trả rác: 503', async () => {
  for (const m of [500, 429, 'không phải JSON', '[]', '{"kind":"run_tool","tool":"payment.pay"}']) {
    process.env.GROQ_KEYS = `loi-${++keyNo}`;
    invalidateKeyCache();
    modelSays = m;
    const r = await call(ask('gọi video cho Lan'));
    assert.deepEqual([r.status, r.body], [503, { error: 'model_unavailable' }], String(m));
  }
});

test('giờ hẹn trong quá khứ hoặc ngày không có thật thì không làm ngay', async () => {
  for (const at of ['2026-12-30T08:00:00+07:00', '2027-02-30T08:00:00+07:00', 123]) {
    modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: ['call'], slots: {}, at });
    const r = await call(ask('gọi video cho Lan'));
    assert.equal(r.body.kind, 'unsupported', String(at));
  }
});

test('ngày giờ sai khuôn bị bỏ, giờ một chữ số được thêm số 0', async () => {
  modelSays = JSON.stringify({ kind: 'task', skill: 'move_once', slots: { title: 'thuốc', date: '30/12', new_time: '8:00' } });
  let r = await call(ask('chuyển giờ thuốc sang 8 giờ sáng'));
  assert.deepEqual(r.body.slots, { title: 'thuốc', new_time: '08:00' });
  modelSays = JSON.stringify({ kind: 'task', skill: 'move_once', slots: { date: '2027-02-30', new_time: '25:00' } });
  r = await call(ask('chuyển giờ thuốc'));
  assert.deepEqual(r.body.slots, {});
});

test('model tự điền giờ tối hay "hôm nay" thì bỏ đi để điện thoại hỏi', async () => {
  const move = (slots: Record<string, string>) => JSON.stringify({ kind: 'task', skill: 'move_once', slots });
  const run = async (text: string, slots: Record<string, string>, lang = 'vi') => {
    modelSays = move(slots);
    const { body } = await call(ask(text, lang));
    return [body.slots.date ?? null, body.slots.new_time ?? null, body.time_choices ?? null];
  };
  const both = ['08:00', '20:00'];
  const d = '2026-12-30';
  // Không nói buổi: hai giờ để chọn. Không nói ngày: bỏ ngày.
  assert.deepEqual(await run('dời giờ uống thuốc sang 8 giờ', { date: d, new_time: '20:00' }), [null, null, both]);
  assert.deepEqual(await run('dời giờ uống thuốc sáng sang 8 giờ', { new_time: '08:00' }), [null, null, both]);
  assert.deepEqual(await run('move my medicine to 8', { date: d, new_time: '08:00' }, 'en'), [null, null, both]);
  assert.deepEqual(await run('把吃藥改到八點', { new_time: '20:00' }, 'zh-Hant'), [null, null, both]);
  assert.deepEqual(await run('dời thuốc sang 12 giờ', { new_time: '12:00' }), [null, null, ['12:00', '00:00']]);
  // Nói rõ thì giữ.
  assert.deepEqual(await run('hôm nay dời thuốc sang 8 giờ tối', { date: d, new_time: '20:00' }), [d, '20:00', null]);
  assert.deepEqual(await run('mai dời thuốc sang 20 giờ', { date: d, new_time: '20:00' }), [d, '20:00', null]);
  assert.deepEqual(await run('move my medicine to 8 pm today', { date: d, new_time: '20:00' }, 'en'), [d, '20:00', null]);
  assert.deepEqual(await run('今日把吃藥改到晚上八點', { date: d, new_time: '20:00' }, 'zh-Hant'), [d, '20:00', null]);
  // "Mai" viết hoa là tên người, không phải ngày mai.
  assert.deepEqual(await run('dời lịch gọi Mai sang 8 giờ sáng', { date: d, new_time: '08:00' }), [null, '08:00', null]);
});

test('câu trỏ vào tờ đang mở thì báo cho điện thoại; tên lịch model tự nghĩ thì bỏ', async () => {
  modelSays = JSON.stringify({ kind: 'task', skill: 'document_to_calendar', slots: { title: 'Khám tim' } });
  let r = await call(ask('đặt lịch theo cái đó', 'vi', { context: { has_open_document: true } }));
  assert.equal(r.body.points_at_open, true);
  assert.deepEqual(r.body.slots, {});
  r = await call(ask('tìm phiếu khám tim'));
  assert.equal(r.body.points_at_open, undefined);
});

test('dùng model lớn; chữ đệm trước tên lời nhắc bị bỏ để điện thoại tìm ra', async () => {
  modelSays = JSON.stringify({ kind: 'task', skill: 'move_once', slots: { title: 'giờ uống thuốc', new_time: '20:00' } });
  const r = await call(ask('chuyển giờ uống thuốc sang 8 giờ tối'));
  assert.equal(r.body.slots.title, 'uống thuốc');
  assert.equal(JSON.parse(asked[0]).model, 'openai/gpt-oss-120b');
  for (const [said, title] of [['medicine reminder', 'medicine'], ['吃藥提醒', '吃藥']]) {
    modelSays = JSON.stringify({ kind: 'task', skill: 'move_once', slots: { title: said } });
    assert.equal((await call(ask(`move ${said}`, 'en'))).body.slots.title, title);
  }
});

const VY_SKILLS = new URL('../../packages/vy_core/lib/src/skills.dart', import.meta.url);

// Máy chủ được đưa lên trước app: khi chưa có packages/vy_core thì chưa có gì để so.
test('danh mục của máy chủ khớp packages/vy_core/lib/src/skills.dart', { skip: !existsSync(VY_SKILLS) }, () => {
  const dart = readFileSync(VY_SKILLS, 'utf8');
  const found: Record<string, { steps: string[]; slots: string[] }> = {};
  // Mỗi kỹ năng là một đoạn bắt đầu bằng `Skill(` rồi tới mã trong nháy đơn (không tính SkillStep, ToolSpec).
  for (const block of dart.split(/\bSkill\(\s*(?=')/).slice(1)) {
    const id = /^'(\w+)'/.exec(block)![1];
    const slots = [.../slots:\s*\{([^}]*)\}/.exec(block)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    found[id] = { slots, steps: [...block.matchAll(/SkillStep\(\s*'(\w+)'/g)].map((m) => m[1]) };
  }
  assert.deepEqual(Object.keys(found).sort(), Object.keys(SKILLS).sort());
  for (const [id, s] of Object.entries(SKILLS)) {
    assert.deepEqual(found[id].steps, [...s.steps], `bước của ${id}`);
    const serverSlots = found[id].slots.filter((x) => !(PHONE_ONLY_SLOTS as readonly string[]).includes(x));
    assert.deepEqual(serverSlots.sort(), [...s.slots].sort(), `ô của ${id}`);
  }
  const follows = [...dart.matchAll(/follows: '(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(follows, Object.values(FOLLOWS).flatMap((f) => Object.values(f)));
});

test('mode chỉ được nhận khi câu có chữ nói ra đúng kiểu đó', async () => {
  const ask2 = async (text: string, mode: unknown) => {
    modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: ['call'], slots: { mode } });
    return (await call(ask(text))).body.slots as Record<string, string>;
  };
  for (const [text, mode] of [
    ['gọi cho Lan', 'video'],
    ['gọi cho Lan', 'voice'],
    ['gọi điện cho Lan', 'video'],
    ['gọi video cho Lan', 'voice'],
    ['during dinner call Lan', 'voice'],
    ['gọi video cho Lan', 'fax'],
    ['gọi video cho Lan', 'toString'],
  ]) {
    assert.deepEqual(await ask2(text, mode), {}, `${text} / ${mode}`);
  }
  // "gọi điện video" là video.
  assert.deepEqual(await ask2('gọi điện video cho Lan', 'video'), { mode: 'video' });
});

test('model chỉ ghi năm bước cũ: chọn kiểu gọi vẫn tính theo bước gọi', async () => {
  const old = ['open_contacts', 'focus_search', 'search', 'select', 'call'];
  modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: old, slots: {}, help: 2 });
  let r = await call(ask('chỉ tôi cách gọi'));
  assert.deepEqual([r.body.delegated, r.body.reserved], [[], [...SKILLS.video_call.steps]]);
  modelSays = JSON.stringify({ kind: 'task', skill: 'video_call', delegated: old, slots: { name: 'Mai' } });
  r = await call(ask('không, gọi Mai', 'vi', { context: { open_skill: 'video_call' } }));
  assert.deepEqual(r.body.delegated, []);
});
