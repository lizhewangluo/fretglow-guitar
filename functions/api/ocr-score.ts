import { runVisionJsonCompletion, type AiEnv } from '../../server/aiClient';
import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import { getSessionUser } from '../../server/authHelpers';

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  hintTitle?: string;
}

const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkSoftRateLimit(request: Request, maxPerMin = 12): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

export const onRequestPost = async (context: { request: Request; env: AiEnv & CloudDbEnv }): Promise<Response> => {
  const started = Date.now();

  if (context.env.DB) {
    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号后再使用 AI 拍谱' }, 401, context.request);
    }
  }

  if (!checkSoftRateLimit(context.request, 12)) {
    return jsonResponse({ ok: false, error: '识谱请求太频繁，请稍等 1 分钟后再试' }, 429, context.request);
  }

  try {
    const body = (await context.request.json()) as OcrRequestBody;
    if (!body.imageBase64) {
      return jsonResponse({ ok: false, error: '缺少图片数据' }, 400, context.request);
    }

    const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
    if (cleanBase64.length > 8_000_000) {
      return jsonResponse({ ok: false, error: '图片体积过大，请重新拍摄或裁切后上传' }, 413, context.request);
    }

    const mimeType = body.mimeType || 'image/jpeg';
    const prompt = `You are a professional guitar score transcription engine. Inspect this guitar chord chart / sheet music image and extract:
- title (string, song name if visible, else "${body.hintTitle || '识别曲谱'}")
- artist (string, artist name if visible, else "AI 视觉识谱")
- key (string, musical key such as C, G, D, Am, Em)
- bpm (integer between 55 and 160, default 84 if not shown)
- timeSig ("4/4" or "3/4")
- chords (array of 4 to 32 valid guitar chord symbols in playback order, e.g. ["C","G/B","Am","Em","F","C","Dm7","G7"]).
Return strict JSON only.`;

    const jsonSchema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        artist: { type: 'string' },
        key: { type: 'string' },
        bpm: { type: 'integer' },
        timeSig: { type: 'string', enum: ['4/4', '3/4'] },
        chords: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'key', 'bpm', 'timeSig', 'chords'],
    };

    const result = await runVisionJsonCompletion(context.env, {
      prompt,
      cleanBase64,
      mimeType,
      jsonSchema,
    });

    if (!result.ok) {
      console.error(JSON.stringify({ event: 'ocr_fail', error: result.error, ms: Date.now() - started }));
      const status = result.error === 'NO_PROVIDER_CONFIGURED' ? 503 : 502;
      return jsonResponse(
        { ok: false, fallback: true, error: '云端识谱服务暂时繁忙，请稍后再试或手动粘贴和弦' },
        status,
        context.request
      );
    }

    let parsed: { chords?: unknown[]; [key: string]: unknown } = {};
    try {
      parsed = JSON.parse(result.rawJson || '{}') as { chords?: unknown[]; [key: string]: unknown };
    } catch {
      const m = (result.rawJson || '').match(/\{[\s\S]*\}/);
      if (!m) {
        return jsonResponse({ ok: false, error: '识谱结果解析失败，请拍清晰一点重试' }, 502, context.request);
      }
      parsed = JSON.parse(m[0]) as { chords?: unknown[]; [key: string]: unknown };
    }
    console.log(
      JSON.stringify({
        event: 'ocr_success',
        provider: result.provider,
        model: result.model,
        chordsCount: Array.isArray(parsed.chords) ? parsed.chords.length : 0,
        ms: Date.now() - started,
      })
    );

    return jsonResponse(
      { ok: true, result: parsed, provider: result.provider, model: result.model },
      200,
      context.request
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'ocr_exception', error: String(err), ms: Date.now() - started }));
    return jsonResponse({ ok: false, error: '识谱解析异常，请检查图片清晰度后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
