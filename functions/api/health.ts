/**
 * Cloudflare Pages Function: GET /api/health
 * Safe status check reporting whether GEMINI_API_KEY is configured (never exposes secret values).
 */

interface Env {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

export const onRequestGet = async (context: { env: Env }): Promise<Response> => {
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'fretglow-guitar-api',
      model: context.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      aiConfigured: Boolean(context.env.GEMINI_API_KEY),
      ts: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
    }
  );
};
