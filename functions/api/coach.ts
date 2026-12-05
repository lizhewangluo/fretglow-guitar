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

export const onRequestPost = async (context: { request: Request; env: Env }): Promise<Response> => {
  const started = Date.now();
  const corsHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 503, headers: corsHeaders });
    }

    const body = (await context.request.json()) as CoachRequestBody;
    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return new Response(JSON.stringify({ ok: false, error: 'Empty prompt' }), { status: 400, headers: corsHeaders });
    }

    const model = context.env.GEMINI_MODEL || 'gemini-3.8-flash';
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
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 502, headers: corsHeaders });
    }

    const data = (await res.json()) as { outputs?: { type?: string; text?: string }[] };
    const reply = data.outputs?.find((o) => typeof o.text === 'string')?.text?.trim();
    if (!reply) {
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 502, headers: corsHeaders });
    }

    console.log(JSON.stringify({ event: 'coach_success', model, ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: true, reply }), { status: 200, headers: corsHeaders });
  } catch (err) {
    console.error(JSON.stringify({ event: 'coach_exception', error: String(err), ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 500, headers: corsHeaders });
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
