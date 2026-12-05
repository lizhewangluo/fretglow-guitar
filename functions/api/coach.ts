/**
 * Cloudflare Pages Function: POST /api/coach
 * Context-aware AI Guitar Coach ("光音 · AI 吉他陪练") powered by Gemini 3.8 Flash.
 */

interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

interface CoachRequestBody {
  prompt?: string;
  lang?: 'zh' | 'en';
  context?: { page?: string; detail?: string };
  stats?: { sessionsThisWeek?: number; checkupsPassed?: number; masteredLessons?: string[] };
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

const coachIpHits = new Map<string, { count: number; resetAt: number }>();

function checkCoachRateLimit(request: Request, maxPerMin = 20): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const entry = coachIpHits.get(ip);
  if (!entry || now > entry.resetAt) {
    coachIpHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const started = Date.now();

  if (!checkCoachRateLimit(context.request, 20)) {
    return new Response(JSON.stringify({ ok: false, fallback: true, error: 'Rate limit exceeded' }), {
      status: 429,
      headers: CORS_HEADERS,
    });
  }

  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 503, headers: CORS_HEADERS });
    }

    const body = (await context.request.json()) as CoachRequestBody;
    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return new Response(JSON.stringify({ ok: false, error: 'Empty prompt' }), { status: 400, headers: CORS_HEADERS });
    }

    const model = context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const lang = body.lang === 'en' ? 'English' : 'Simplified Chinese';
    const sysInstruction = `You are "光音 (FretGlow AI Guitar Coach)", an encouraging, scientifically grounded guitar teacher trained in Jiayin Music's visual pedagogy (3-word clean tone: 靠品丝 2mm / 立指尖 90° / 留虎口 O-gap; 4-finger color codes; anchor-finger switching; C/G capo clock; 5-note pentatonic soloing; ergonomic kids sizing 30"-41").
Reply concisely in ${lang} (<=180 words) with actionable step-by-step practice advice.
Current app context: ${JSON.stringify(body.context || {})}.
User weekly stats: ${JSON.stringify({
      sessions: body.stats?.sessionsThisWeek ?? 0,
      checkups: body.stats?.checkupsPassed ?? 0,
      masteredTheory: body.stats?.masteredLessons?.length ?? 0,
    })}.`;

    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model,
        system_instruction: sysInstruction,
        input: prompt,
      }),
    });

    if (!res.ok) {
      console.error(JSON.stringify({ event: 'coach_upstream_error', status: res.status, ms: Date.now() - started }));
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 502, headers: CORS_HEADERS });
    }

    const data = (await res.json()) as InteractionResponse;
    const reply = extractInteractionText(data);
    if (!reply) {
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 502, headers: CORS_HEADERS });
    }

    console.log(JSON.stringify({ event: 'coach_success', model, ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: true, reply, model }), { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    console.error(JSON.stringify({ event: 'coach_exception', error: String(err), ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 500, headers: CORS_HEADERS });
  }
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
