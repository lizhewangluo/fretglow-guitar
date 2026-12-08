/**
 * Minimal Cloudflare D1 runtime types and shared helpers for Pages Functions.
 */

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface CloudDbEnv {
  DB?: D1DatabaseLike;
  TEACHER_ADMIN_PIN?: string;
  WECHAT_APP_ID?: string;
  WECHAT_APP_SECRET?: string;
  WECHAT_OAUTH_TYPE?: string;
  SSO_COOKIE_DOMAIN?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
}

export const API_CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Teacher-Pin, X-Teacher-Token, Authorization',
  'Cache-Control': 'no-store',
};

const LAN_IPV4_RE = /^192\.168\.\d{1,3}\.\d{1,3}$/;

function isTrustedOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    const h = u.hostname.toLowerCase();
    return (
      h === '031988.xyz' ||
      h.endsWith('.031988.xyz') ||
      h === 'fretglow-guitar.pages.dev' ||
      (h.endsWith('.fretglow-guitar.pages.dev') && /^[a-z0-9-]+$/.test(h.split('.')[0])) ||
      h === 'fretglow-guitar-j2omohnh.edgeone.dev' ||
      h === 'word-pk-arena-j2omohnh.edgeone.dev' ||
      h === 'localhost' ||
      h === '127.0.0.1' ||
      LAN_IPV4_RE.test(h) ||
      u.protocol === 'capacitor:' ||
      u.protocol === 'ionic:'
    );
  } catch {
    return false;
  }
}

export function corsHeadersFor(request?: Request): Record<string, string> {
  const origin = request?.headers.get('Origin') || '';
  if (origin && isTrustedOrigin(origin)) {
    return {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Teacher-Pin, X-Teacher-Token, Authorization',
      Vary: 'Origin',
      'Cache-Control': 'no-store',
    };
  }
  return { ...API_CORS_HEADERS };
}

export function jsonResponse(
  body: unknown,
  status = 200,
  request?: Request,
  extraHeaders?: Record<string, string>
): Response {
  const headers: Record<string, string> = {
    ...corsHeadersFor(request),
    ...(extraHeaders || {}),
  };
  return new Response(JSON.stringify(body), { status, headers });
}

export function optionsResponse(request?: Request): Response {
  const headers = corsHeadersFor(request);
  delete headers['Content-Type'];
  return new Response(null, { status: 204, headers });
}

export function isTeacherAuthorized(request: Request, env: CloudDbEnv): boolean {
  const expected = (env.TEACHER_ADMIN_PIN || 'JIAYIN8888').trim();
  const provided = (request.headers.get('X-Teacher-Pin') || '').trim();
  return Boolean(expected && provided && provided === expected);
}
