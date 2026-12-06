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
}

export const API_CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Teacher-Pin, X-Teacher-Passcode, X-Math-Admin',
  'Cache-Control': 'no-store',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: API_CORS_HEADERS });
}

export function optionsResponse(): Response {
  return new Response(null, { status: 204, headers: API_CORS_HEADERS });
}

export function isTeacherAuthorized(request: Request, env: CloudDbEnv): boolean {
  const expected = (env.TEACHER_ADMIN_PIN || 'JIAYIN8888').trim();
  const provided = (request.headers.get('X-Teacher-Pin') || '').trim();
  return Boolean(expected && provided && provided === expected);
}
