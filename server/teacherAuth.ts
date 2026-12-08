import type { CloudDbEnv, D1DatabaseLike } from './d1Types';
import { randomHex } from './authHelpers';
import { hashPassword, verifyPassword } from './emailAuthHelpers';

const TEACHER_COOKIE_NAME = 'fg_teacher_sso';
const TEACHER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INITIAL_FALLBACK_PIN = 'JIAYIN8888';

export interface TeacherAuthConfigRow {
  id: string;
  password_hash: string;
  owner_email: string;
  updated_at: string;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function extractTeacherToken(request: Request): string {
  const hdr = (request.headers.get('X-Teacher-Token') || '').trim();
  if (hdr) return hdr;
  const cookieHeader = request.headers.get('Cookie') || '';
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === TEACHER_COOKIE_NAME && v) {
        try {
          return decodeURIComponent(v);
        } catch {
          return v;
        }
      }
    }
  }
  return '';
}

export function buildTeacherSetCookie(
  token: string,
  request: Request,
  env: CloudDbEnv,
  clear = false
): string {
  let host = '';
  try {
    host = new URL(request.url).hostname.toLowerCase();
  } catch {
    host = '';
  }
  const isProdDomain = host === '031988.xyz' || host.endsWith('.031988.xyz');
  const domainPart = isProdDomain
    ? `; Domain=${(env.SSO_COOKIE_DOMAIN || '.031988.xyz').trim()}`
    : '';
  const securePart = request.url.startsWith('https://') ? '; Secure' : '';
  const maxAge = clear ? 0 : Math.floor(TEACHER_SESSION_TTL_MS / 1000);
  const val = clear ? '' : encodeURIComponent(token);
  return `${TEACHER_COOKIE_NAME}=${val}; Path=/${domainPart}; Max-Age=${maxAge}; SameSite=Lax; HttpOnly${securePart}`;
}

export async function getTeacherAuthConfig(db?: D1DatabaseLike): Promise<TeacherAuthConfigRow | null> {
  if (!db) return null;
  try {
    return await db
      .prepare('SELECT id, password_hash, owner_email, updated_at FROM teacher_auth_config WHERE id = ?')
      .bind('default')
      .first<TeacherAuthConfigRow>();
  } catch {
    return null;
  }
}

export async function getTeacherOwnerEmail(db?: D1DatabaseLike): Promise<string> {
  const cfg = await getTeacherAuthConfig(db);
  return (cfg?.owner_email || '2010916032@qq.com').trim().toLowerCase();
}

export async function verifyTeacherSecret(
  db: D1DatabaseLike | undefined,
  env: CloudDbEnv,
  secret: string
): Promise<{ valid: boolean; needsPasswordChange: boolean }> {
  const clean = (secret || '').trim();
  if (!clean) return { valid: false, needsPasswordChange: false };

  const cfg = await getTeacherAuthConfig(db);
  if (cfg?.password_hash) {
    const ok = await verifyPassword(clean, cfg.password_hash);
    return { valid: ok, needsPasswordChange: false };
  }

  const envPin = (env.TEACHER_ADMIN_PIN || '').trim();
  if (envPin) {
    return { valid: timingSafeEqualStr(clean, envPin), needsPasswordChange: false };
  }

  // Only allow initial bootstrap PIN when neither D1 password nor env PIN has been configured yet,
  // and immediately flag needsPasswordChange so the teacher rotates it inside the console.
  const ok = timingSafeEqualStr(clean, INITIAL_FALLBACK_PIN);
  return { valid: ok, needsPasswordChange: ok };
}

export async function setTeacherPassword(
  db: D1DatabaseLike,
  newPassword: string,
  ownerEmail?: string
): Promise<void> {
  const hash = await hashPassword(newPassword.trim());
  const nowIso = new Date().toISOString();
  const email = (ownerEmail || (await getTeacherOwnerEmail(db))).trim().toLowerCase();
  await db
    .prepare(
      `INSERT INTO teacher_auth_config (id, password_hash, owner_email, updated_at)
       VALUES ('default', ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         password_hash = excluded.password_hash,
         owner_email = CASE WHEN excluded.owner_email != '' THEN excluded.owner_email ELSE teacher_auth_config.owner_email END,
         updated_at = excluded.updated_at`
    )
    .bind(hash, email, nowIso)
    .run();
}

export async function createTeacherSession(
  db: D1DatabaseLike,
  request: Request,
  env: CloudDbEnv,
  label = 'teacher'
): Promise<{ token: string; setCookie: string }> {
  const token = `tch_${randomHex(24)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TEACHER_SESSION_TTL_MS).toISOString();
  await db
    .prepare('INSERT INTO teacher_sessions (token, label, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(token, label.slice(0, 32), expiresAt, now.toISOString())
    .run();
  const setCookie = buildTeacherSetCookie(token, request, env, false);
  return { token, setCookie };
}

export async function destroyTeacherSession(
  db: D1DatabaseLike | undefined,
  request: Request,
  env: CloudDbEnv
): Promise<string> {
  const token = extractTeacherToken(request);
  if (db && token) {
    try {
      await db.prepare('DELETE FROM teacher_sessions WHERE token = ?').bind(token).run();
    } catch {
      /* ignore */
    }
  }
  return buildTeacherSetCookie('', request, env, true);
}

export async function isTeacherSessionValid(
  db: D1DatabaseLike | undefined,
  request: Request
): Promise<boolean> {
  if (!db) return false;
  const token = extractTeacherToken(request);
  if (!token) return false;
  try {
    const row = await db
      .prepare('SELECT token, expires_at FROM teacher_sessions WHERE token = ?')
      .bind(token)
      .first<{ token: string; expires_at: string }>();
    if (!row) return false;
    if (row.expires_at && Date.parse(row.expires_at) < Date.now()) {
      await db.prepare('DELETE FROM teacher_sessions WHERE token = ?').bind(token).run();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Primary async authorization guard for ALL teacher admin endpoints:
 * 1) Validates HttpOnly cookie / X-Teacher-Token session in D1 `teacher_sessions`.
 * 2) Falls back to X-Teacher-Pin verified via D1 PBKDF2 hash or env.TEACHER_ADMIN_PIN.
 */
export async function isTeacherAuthorizedAsync(
  request: Request,
  env: CloudDbEnv
): Promise<boolean> {
  if (await isTeacherSessionValid(env.DB, request)) {
    return true;
  }
  const providedPin = (request.headers.get('X-Teacher-Pin') || '').trim();
  if (!providedPin) return false;
  const check = await verifyTeacherSecret(env.DB, env, providedPin);
  return check.valid;
}

/**
 * Persistent D1 rate limiter across Cloudflare PoPs.
 */
export async function checkD1Lockout(
  db: D1DatabaseLike | undefined,
  bucketKey: string
): Promise<{ locked: boolean; retryAfterSec: number }> {
  if (!db) return { locked: false, retryAfterSec: 0 };
  try {
    const row = await db
      .prepare('SELECT locked_until FROM auth_rate_limits WHERE bucket_key = ?')
      .bind(bucketKey)
      .first<{ locked_until?: string }>();
    if (row?.locked_until) {
      const untilMs = Date.parse(row.locked_until);
      if (untilMs > Date.now()) {
        return { locked: true, retryAfterSec: Math.max(1, Math.ceil((untilMs - Date.now()) / 1000)) };
      }
    }
  } catch {
    /* ignore */
  }
  return { locked: false, retryAfterSec: 0 };
}

export async function recordD1AuthFailure(
  db: D1DatabaseLike | undefined,
  bucketKey: string,
  maxHits = 5,
  windowSec = 900,
  lockSec = 900
): Promise<{ locked: boolean; remaining: number }> {
  if (!db) return { locked: false, remaining: maxHits };
  try {
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const row = await db
      .prepare('SELECT hits, window_start FROM auth_rate_limits WHERE bucket_key = ?')
      .bind(bucketKey)
      .first<{ hits?: number; window_start?: string }>();
    const expired = !row?.window_start || now - Date.parse(row.window_start) > windowSec * 1000;
    const nextHits = expired ? 1 : (Number(row?.hits) || 0) + 1;
    const nextWindow = expired ? nowIso : row?.window_start || nowIso;
    const lockedUntil = nextHits >= maxHits ? new Date(now + lockSec * 1000).toISOString() : '';

    await db
      .prepare(
        `INSERT INTO auth_rate_limits (bucket_key, hits, window_start, locked_until)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(bucket_key) DO UPDATE SET
           hits = excluded.hits,
           window_start = excluded.window_start,
           locked_until = excluded.locked_until`
      )
      .bind(bucketKey, nextHits, nextWindow, lockedUntil)
      .run();
    return { locked: Boolean(lockedUntil), remaining: Math.max(0, maxHits - nextHits) };
  } catch {
    return { locked: false, remaining: maxHits };
  }
}

export async function clearD1AuthLimit(
  db: D1DatabaseLike | undefined,
  bucketKey: string
): Promise<void> {
  if (!db) return;
  try {
    await db.prepare('DELETE FROM auth_rate_limits WHERE bucket_key = ?').bind(bucketKey).run();
  } catch {
    /* ignore */
  }
}
