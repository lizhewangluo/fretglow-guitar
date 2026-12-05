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

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const started = Date.now();
  const corsHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          ok: false,
          fallback: true,
          error: '云端暂未配置 GEMINI_API_KEY 密钥，请先在 Cloudflare Pages 环境变量中设置后再启用云端拍照识谱。',
        }),
        { status: 503, headers: corsHeaders }
      );
    }

    const body = (await context.request.json()) as OcrRequestBody;
    if (!body.imageBase64) {
      return new Response(JSON.stringify({ ok: false, error: '缺少图片数据' }), { status: 400, headers: corsHeaders });
    }

    const model = context.env.GEMINI_MODEL || 'gemini-3.8-flash';
    const cleanBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '');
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
        { status: 502, headers: corsHeaders }
      );
    }

    const data = (await res.json()) as {
      outputs?: { type?: string; text?: string }[];
    };
    const rawJsonText = data.outputs?.find((o) => typeof o.text === 'string')?.text ?? '{}';
    const parsed = JSON.parse(rawJsonText);

    console.log(
      JSON.stringify({
        event: 'ocr_success',
        model,
        chordsCount: Array.isArray(parsed.chords) ? parsed.chords.length : 0,
        ms: Date.now() - started,
      })
    );

    return new Response(JSON.stringify({ ok: true, result: parsed }), { status: 200, headers: corsHeaders });
  } catch (err) {
    console.error(JSON.stringify({ event: 'ocr_exception', error: String(err), ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: false, error: '识谱解析异常，请检查图片清晰度后重试' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
