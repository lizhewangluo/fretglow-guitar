import { runTextCompletion, type AiEnv } from '../../server/aiClient';

interface CoachRequestBody {
  prompt?: string;
  lang?: 'zh' | 'en';
  context?: { page?: string; detail?: string };
  stats?: { sessionsThisWeek?: number; checkupsPassed?: number; masteredLessons?: string[] };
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

export const onRequestPost = async (context: { request: Request; env: AiEnv }): Promise<Response> => {
  const started = Date.now();

  if (!checkCoachRateLimit(context.request, 20)) {
    return new Response(JSON.stringify({ ok: false, fallback: true, error: 'Rate limit exceeded' }), {
      status: 429,
      headers: CORS_HEADERS,
    });
  }

  try {
    const body = (await context.request.json()) as CoachRequestBody;
    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return new Response(JSON.stringify({ ok: false, error: 'Empty prompt' }), { status: 400, headers: CORS_HEADERS });
    }

    const lang = body.lang === 'en' ? 'English' : 'Simplified Chinese';
    const systemInstruction = `You are "光音 (FretGlow AI Guitar Coach)", an encouraging, scientifically grounded guitar teacher trained in Jiayin Music's visual pedagogy (3-word clean tone: 靠品丝 2mm / 立指尖 90° / 留虎口 O-gap; 4-finger color codes; anchor-finger switching; C/G capo clock; 5-note pentatonic soloing; ergonomic kids sizing 30"-41").
Reply concisely in ${lang} (<=180 words) with actionable step-by-step practice advice.
Current app context: ${JSON.stringify(body.context || {})}.
User weekly stats: ${JSON.stringify({
      sessions: body.stats?.sessionsThisWeek ?? 0,
      checkups: body.stats?.checkupsPassed ?? 0,
      masteredTheory: body.stats?.masteredLessons?.length ?? 0,
    })}.`;

    const result = await runTextCompletion(context.env, { systemInstruction, prompt });
    if (!result.ok) {
      console.error(JSON.stringify({ event: 'coach_fail', error: result.error, ms: Date.now() - started }));
      const status = result.error === 'NO_PROVIDER_CONFIGURED' ? 503 : 502;
      return new Response(JSON.stringify({ ok: false, fallback: true }), { status, headers: CORS_HEADERS });
    }

    console.log(
      JSON.stringify({ event: 'coach_success', provider: result.provider, model: result.model, ms: Date.now() - started })
    );
    return new Response(
      JSON.stringify({ ok: true, reply: result.text, provider: result.provider, model: result.model }),
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'coach_exception', error: String(err), ms: Date.now() - started }));
    return new Response(JSON.stringify({ ok: false, fallback: true }), { status: 500, headers: CORS_HEADERS });
  }
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, { status: 204, headers: CORS_HEADERS });
