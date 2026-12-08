import { runTextCompletion, type AiEnv } from '../../server/aiClient';
import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import { getSessionUser } from '../../server/authHelpers';

interface CoachRequestBody {
  prompt?: string;
  lang?: 'zh' | 'en';
  context?: { page?: string; detail?: string };
  stats?: { sessionsThisWeek?: number; checkupsPassed?: number; masteredLessons?: string[] };
}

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

export const onRequestPost = async (context: { request: Request; env: AiEnv & CloudDbEnv }): Promise<Response> => {
  const started = Date.now();

  if (context.env.DB) {
    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号后再使用 AI 陪练' }, 401, context.request);
    }
  }

  if (!checkCoachRateLimit(context.request, 20)) {
    return jsonResponse({ ok: false, fallback: true, error: '提问太频繁，请稍等 1 分钟再试' }, 429, context.request);
  }

  try {
    const body = (await context.request.json()) as CoachRequestBody;
    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return jsonResponse({ ok: false, error: '请输入你想问的问题' }, 400, context.request);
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
      return jsonResponse({ ok: false, fallback: true }, status, context.request);
    }

    console.log(
      JSON.stringify({ event: 'coach_success', provider: result.provider, model: result.model, ms: Date.now() - started })
    );
    return jsonResponse(
      { ok: true, reply: result.text, provider: result.provider, model: result.model },
      200,
      context.request
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'coach_exception', error: String(err), ms: Date.now() - started }));
    return jsonResponse({ ok: false, fallback: true }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
