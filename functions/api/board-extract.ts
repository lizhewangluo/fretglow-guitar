import { runStructuredJsonCompletion, type AiEnv } from '../../server/aiClient';
import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import { getSessionUser } from '../../server/authHelpers';
import type { BoardMode } from '../../src/types/boardLesson';

export interface ExtractedProblem {
  index: number;
  label: string;
  subject: string;
  title: string;
  text: string;
  hasFigure?: boolean;
}

const extractRateMap = new Map<string, { count: number; resetAt: number }>();

function checkExtractLimit(request: Request, maxPerMin = 12): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const entry = extractRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    extractRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

export const onRequestPost = async (context: { request: Request; env: AiEnv & CloudDbEnv }): Promise<Response> => {
  if (context.env.DB) {
    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号后再使用拍照拆题' }, 401, context.request);
    }
  }
  if (!checkExtractLimit(context.request, 12)) {
    return jsonResponse({ ok: false, error: '拆题过于频繁，请稍等 1 分钟再试' }, 429, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      mode?: BoardMode;
      imageBase64?: string;
      mimeType?: string;
      hintText?: string;
    };

    const mode: BoardMode = body.mode === 'guitar' ? 'guitar' : 'stem';
    const rawImg = (body.imageBase64 || '').trim();
    const cleanBase64 = rawImg.includes(',') ? rawImg.split(',')[1] : rawImg;
    const mimeType = body.mimeType || 'image/jpeg';
    const hintText = (body.hintText || '').trim().slice(0, 300);

    if (!cleanBase64) {
      return jsonResponse({ ok: false, error: '请先拍照或上传包含题目的图片' }, 400);
    }

    const systemInstruction =
      mode === 'guitar'
        ? `你是吉他乐理与识谱拆题助手。请快速扫描图片中的全部乐理题、和弦练习或小节难点，把每一道独立题目完整准确地抄录出来（最多 8 道）。
严格返回合法 JSON：
{ "questions": [ { "index": 1, "label": "第 1 题", "subject": "吉他乐理/识谱", "title": "10字以内短标题", "text": "完整题目或乐谱难点文字描述（含全部已知条件、调号、和弦名）", "hasFigure": true } ] }`
        : `你是中小学与高中作业试卷快速拆题助手。请精准识别整页图片里的全部独立题目（从上到下、从左到右，最多 8 道），把每道题的题干、数字、单位、选项、图形已知条件完整准确抄录出来，绝不漏条件、绝不串题！
严格返回合法 JSON：
{ "questions": [ { "index": 1, "label": "第 1 题", "subject": "小学数学/初中几何/物理/化学等", "title": "12字以内短标题", "text": "完整题干文字（如原题带几何图/电路图，请把图中标注的长度、角度、字母关系也用文字写清楚）", "hasFigure": false } ] }`;

    const prompt = hintText
      ? `请把这张图片中的所有独立题目拆成列表（用户补充提示：${hintText}），严格输出 JSON。`
      : '请快速识别并拆出这张图片中的全部独立题目（最多 8 道），严格输出 JSON。';

    const aiRes = await runStructuredJsonCompletion(context.env, {
      systemInstruction,
      prompt,
      cleanBase64,
      mimeType,
    });

    if (!aiRes.ok) {
      return jsonResponse({ ok: false, error: '拆题引擎暂时繁忙，请稍后重试' }, 502, context.request);
    }

    let parsed: { questions?: Partial<ExtractedProblem>[] };
    try {
      parsed = JSON.parse(aiRes.rawJson) as { questions?: Partial<ExtractedProblem>[] };
    } catch {
      const m = aiRes.rawJson.match(/\{[\s\S]*\}/);
      if (!m) return jsonResponse({ ok: false, error: '拆题结果解析失败，请重新拍摄清晰照片' }, 502);
      parsed = JSON.parse(m[0]) as { questions?: Partial<ExtractedProblem>[] };
    }

    const questions: ExtractedProblem[] = (Array.isArray(parsed.questions) ? parsed.questions : [])
      .slice(0, 8)
      .map((q, idx) => ({
        index: Number(q.index) || idx + 1,
        label: String(q.label || `第 ${idx + 1} 题`).slice(0, 20),
        subject: String(q.subject || (mode === 'guitar' ? '吉他乐理' : '数学')).slice(0, 20),
        title: String(q.title || `题目 ${idx + 1}`).slice(0, 32),
        text: String(q.text || '').trim().slice(0, 800),
        hasFigure: Boolean(q.hasFigure),
      }))
      .filter((q) => q.text.length > 0);

    if (questions.length === 0) {
      return jsonResponse({ ok: false, error: '未能在图片中清晰识别到题目文字，请拉近镜头重新拍摄' }, 422);
    }

    return jsonResponse({
      ok: true,
      count: questions.length,
      provider: aiRes.provider,
      model: aiRes.model,
      questions,
    }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'board_extract_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '整页拆题失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
