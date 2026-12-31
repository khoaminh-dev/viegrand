/**
 * Chạy bộ câu thử của /api/understand qua model THẬT (Groq) để xem model hiểu đúng tới đâu.
 * Không nằm trong `npm test` vì cần khoá và mạng. Mỗi câu một lượt gọi ngắn.
 *
 * Cách chạy (PowerShell):
 *   $env:GROQ_KEYS = "<khoá Groq>"
 *   cd api
 *   node --import ./_tests/register_ts.mjs _tests/understand_llm.ts
 *
 * So `kind`, kỹ năng, bước giao, bước giữ, ô dữ liệu, giờ hẹn, `help`; không so lời `say`. Không in khoá.
 */
import { readFileSync } from 'node:fs';
import { buildMessages, parseRequest, toReply, understandModel, type Reply } from '../_lib/understand/reply.ts';
import { groqJsonChat } from '../_lib/voice/providers.ts';

type Case = { id: string; lang: string; text: string; context?: Record<string, unknown>; expect: Reply };
const fx = JSON.parse(readFileSync(new URL('./fixtures/understand_cases.json', import.meta.url), 'utf8')) as {
  now: string;
  cases: Case[];
};

/** Phần phải khớp; thứ tự khoá trong `slots` và chữ hoa thường không tính. */
const shape = (r: Reply) =>
  r.kind !== 'task'
    ? r.kind
    : JSON.stringify([r.skill, ...[r.delegated, r.reserved].map((x) => x.filter((s) => s !== 'choose_mode')), Object.entries(r.slots).map(([k, v]) => `${k}=${v.toLowerCase()}`).sort(), r.at, r.help ?? null]);

// Những câu mà fixtures cố tình để model giả trả SAI, nên đáp án của chúng không phải đáp án cho model thật.
const FAKE_ONLY = new Set(['vi_model_tu_viet_noi_dung', 'vi_model_bia_ten', 'en_bad_time', 'zh_message_rewritten', 'vi_model_doan_kieu_goi']);

let ok = 0;
let total = 0;
for (const c of fx.cases.filter((x) => !FAKE_ONLY.has(x.id))) {
  total++;
  const input = parseRequest({ v: 1, text: c.text, lang: c.lang, now: fx.now, context: c.context })!;
  try {
    const got = toReply(JSON.parse((await groqJsonChat(buildMessages(input), 900, 5000, understandModel())).text), input);
    const pass = shape(got) === shape(c.expect);
    if (pass) ok++;
    console.log(`${pass ? 'ĐẠT ' : 'SAI '} ${c.id}: ${c.text}${pass ? '' : `\n      nhận ${shape(got)}\n      cần  ${shape(c.expect)}`}`);
  } catch (e) {
    console.log(`LỖI  ${c.id}: ${(e as Error).message}`);
  }
}
console.log(`\n${ok}/${total} câu đạt.`);
