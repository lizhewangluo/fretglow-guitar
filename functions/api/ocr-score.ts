/**
 * Cloudflare Pages Function: POST /api/ocr-score
 * Uses Gemini Interactions API (gemini-3.8-flash) with Structured JSON Output
 * to transcribe any uploaded guitar chord-sheet photo into a live playable song!
 */

interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  hintTitle?: string;
}

interface InteractionResponse {
  output_text?: string;
  outputs?: { type?: string; text?: string }[];
  steps?: {
    type?: string;
    content?: { type?: string; text?: string }[];
  }[];
}

function extractInteractionText(data: InteractionResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data.steps)) {
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const hit = step.content.find((c) => typeof c?.text === 'string' && c.text.trim());
        if (hit?.text) return hit.text.trim();
      }
    }
  }
  if (Array.isArray(data.outputs)) {
    const hit = data.outputs.find((o) => typeof o?.text === 'string' && o.text.trim());
    if (hit?.text) return hit.text.trim();
  }
  return '';
}

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkSoftRateLimit(request: Request, maxPerMin = 15): boolean {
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

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const started = Date.now();

  if (!checkSoftRateLimit(context.request, 12)) {
    return new Response(
      JSON.stringify({ ok: false, error: '识谱请求太频繁，请稍等 1 分钟后再试' }),
      { status: 429, headers: CORS_HEADERS }
    );
  }

  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          fallback: true,
          error: '云端暂未配置 GEMINI_API_KEY 密钥，请先在 Cloudflare Pages 环境变量中设置后再启用云端拍照识谱。',
        }),
        { status: 503, headers: CORS_HEADERS }
      );
    }

    const body = (await context.request.json()) as OcrRequestBody;
    if (!body.imageBase64) {
      return new Response(JSON.stringify({ ok: false, error: '缺少图片数据' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
    if (cleanBase64.length > 8_000_000) {
      return new Response(JSON.stringify({ ok: false, error: '图片体积过大，请重新拍摄或裁切后上传' }), {
        status: 413,
        headers: CORS_HEADERS,
      });
    }

    const model = context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const mimeType = body.mimeType || 'image/jpeg';

    const payload = {
      model,
      input: [
        {
          type: 'text',
          text: `You are a professional guitar score transcription engine. Inspect this guitar chord chart / sheet music image and extract:
- title (string, song name if visible, else "${body.hintTitle || '识别曲谱'}")
- artist (string, artist name if visible, else "AI 视觉识谱")
- key (string, musical key such as C, G, D, Am, Em)
- bpm (integer between 55 and 160, default 84 if not shown)
- timeSig ("4/4" or "3/4")
- chords (array of 4 to 32 valid guitar chord symbols in playback order, e.g. ["C","G/B","Am","Em","F","C","Dm7","G7"]).
Return strict JSON only.`,
        },
        {
          type: 'image',
          data: cleanBase64,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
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
        },
      },
    };

    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(JSON.stringify({ event: 'ocr_upstream_error', status: res.status, ms: Date.now() - started }));
      return new Response(
        JSON.stringify({ ok: false, error: `上游视觉服务返回 ${res.status}`, detail: errText.slice(0, 240) }),
        { status: 502, headers: CORS_HEADERS }
      );
    }

    const data = (await res.json()) as InteractionResponse;
    const rawText = extractInteractionText(data).replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(rawText || '{}');

    console.log(
      JSON.stringify({
        event: 'ocr_success',
        model,
        chordsCount: Array.isArray(parsed.chords) ? parsed.chords.length : 0,
        ms: Date.now() - started,
      })
    );

    return new Response(JSON.stringify({ ok: true, result: parsed }), { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    console.error(JSON.stringify({ event: 'ocr_exception', error: String(err), ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: false, error: '识谱解析异常，请检查图片清晰度后重试' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
