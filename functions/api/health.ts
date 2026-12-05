import { getProviderOrder, type AiEnv } from '../../server/aiClient';
import type { CloudDbEnv } from '../../server/d1Types';

export const onRequestGet = async (context: { env: AiEnv & CloudDbEnv }): Promise<Response> => {
  const order = getProviderOrder(context.env);
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'fretglow-guitar-api',
      providerMode: context.env.AI_PROVIDER || 'gemini-first',
      activeChain: order,
      d1Configured: Boolean(context.env.DB),
      teacherPinCustom: Boolean(context.env.TEACHER_ADMIN_PIN),
      gemini: {
        configured: Boolean(context.env.GEMINI_API_KEY),
        model: context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      },
      openaiCompatible: {
        configured: Boolean(context.env.OPENAI_API_KEY && context.env.OPENAI_BASE_URL),
        baseUrl: context.env.OPENAI_BASE_URL || null,
        model: context.env.OPENAI_MODEL || null,
      },
      aiConfigured: order.length > 0,
      ts: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Cache-Control': 'no-store',
      },
    }
  );
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
