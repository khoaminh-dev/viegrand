// POST /api/understand (docs/thiet_ke/GIAO_KEO.md mục 4). Chỉ hiểu câu nói rồi ĐỀ XUẤT; điện thoại quyết và làm.
// Không nhận danh bạ, nội dung giấy tờ hay mã người, và không ghi lại câu nói vào nhật ký.
import type { VercelRequest, VercelResponse } from '../vercel-types.js';
import { rateLimitParallel, requireUser } from '../auth.js';
import { bodyObject } from '../http.js';
import { failCode } from '../voice/llm_body.js';
import { groqJsonChat } from '../voice/providers.js';
import { buildMessages, parseRequest, toReply, understandModel } from './reply.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();
  const uid = await requireUser(req, res);
  if (!uid) return;
  if (!(await rateLimitParallel(uid, 'und', 20, Number(process.env.UNDERSTAND_DAILY_LIMIT ?? 300))))
    return res.status(429).json({ error: 'rate_limited' });

  const input = parseRequest(bodyObject(req));
  if (!input) return res.status(400).json({ error: 'bad_request' });

  try {
    // 900 token: model lớn suy nghĩ bằng chính số này, ít quá thì JSON hỏng.
    const r = await groqJsonChat(buildMessages(input), 900, 5000, understandModel());
    return res.status(200).json(toReply(JSON.parse(r.text), input));
  } catch (e) {
    console.warn('understand', failCode('groq', e)); // chỉ mã lỗi, không có nội dung
    return res.status(503).json({ error: 'model_unavailable' });
  }
}
