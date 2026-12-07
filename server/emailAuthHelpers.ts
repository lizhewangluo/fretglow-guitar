import type { CloudDbEnv, D1DatabaseLike } from './d1Types';
import { randomHex } from './authHelpers';

const EMAIL_REGEX = /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i;
const PBKDF2_ITERATIONS = 100_000;
const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SEND_COOLDOWN_MS = 55 * 1000; // 55s cooldown between sends
const MAX_SENDS_PER_HOUR = 8;
const MAX_VERIFY_ATTEMPTS = 5;

export function normalizeEmail(raw: string): string {
  return (raw || '').trim().toLowerCase().slice(0, 160);
}

export function isValidEmail(email: string): boolean {
  return Boolean(email && email.length <= 160 && EMAIL_REGEX.test(email));
}

function bytesToHex(buf: ArrayBuffer | Uint8Array): string {
  const arr = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(digest);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(bits)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('pbkdf2$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 300_000) return false;
  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return timingSafeEqualHex(bytesToHex(bits), expectedHex);
}

export function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export async function createAndSendEmailCode(
  db: D1DatabaseLike,
  env: CloudDbEnv,
  email: string,
  purpose: 'register' | 'login' | 'reset'
): Promise<{ ok: boolean; status: number; error?: string; cooldownSec?: number }> {
  const apiKey = (env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: '邮件发信服务尚未配置 RESEND_API_KEY，请站长在 Cloudflare 配置 Resend 密钥后重试',
    };
  }

  const now = Date.now();
  const latest = await db
    .prepare(
      'SELECT created_at FROM email_verification_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1'
    )
    .bind(email)
    .first<{ created_at: string }>();

  if (latest?.created_at) {
    const elapsed = now - Date.parse(latest.created_at);
    if (elapsed >= 0 && elapsed < SEND_COOLDOWN_MS) {
      const wait = Math.max(1, Math.ceil((SEND_COOLDOWN_MS - elapsed) / 1000));
      return {
        ok: false,
        status: 429,
        cooldownSec: wait,
        error: `发送太频繁，请 ${wait} 秒后再试`,
      };
    }
  }

  const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();
  const countRow = await db
    .prepare(
      'SELECT COUNT(*) as cnt FROM email_verification_codes WHERE email = ? AND created_at >= ?'
    )
    .bind(email, oneHourAgo)
    .first<{ cnt: number }>();
  if ((Number(countRow?.cnt) || 0) >= MAX_SENDS_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      error: '该邮箱 1 小时内获取验证码次数过多，请稍后再试',
    };
  }

  const code = generateSixDigitCode();
  const codeId = `evc_${randomHex(8)}`;
  const codeHash = await sha256Hex(`${email}:${purpose}:${code}`);
  const nowIso = new Date(now).toISOString();
  const expiresIso = new Date(now + CODE_TTL_MS).toISOString();

  await db
    .prepare(
      `INSERT INTO email_verification_codes (id, email, purpose, code_hash, expires_at, attempts, used, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 0, ?)`
    )
    .bind(codeId, email, purpose, codeHash, expiresIso, nowIso)
    .run();

  const purposeTitle =
    purpose === 'register'
      ? '账号注册验证码'
      : purpose === 'reset'
        ? '重置密码验证码'
        : '快捷登录验证码';

  const fromAddr = (env.RESEND_FROM || '佳茵乐器 · 指板光 <noreply@031988.xyz>').trim();

  const html = `
<!doctype html>
<html lang="zh-CN">
<body style="margin:0;padding:24px;background:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;color:#1C1C1E;">
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:18px;padding:28px 24px;border:1px solid #E5E5EA;">
    <div style="font-size:13px;font-weight:700;color:#FA2D48;letter-spacing:0.5px;">佳茵乐器 · 指板光 &amp; 词海擂台统一账号</div>
    <h1 style="font-size:20px;margin:8px 0 14px;color:#1C1C1E;">您的${purposeTitle}</h1>
    <p style="font-size:14px;line-height:1.65;color:#3A3A3C;margin:0 0 18px;">
      您好！请将下方 6 位数字验证码填入页面，完成验证（<strong>10 分钟内有效</strong>）：
    </p>
    <div style="text-align:center;background:#F2F2F7;border-radius:14px;padding:18px 12px;margin:0 0 18px;">
      <span style="font-family:Consolas,'SF Mono',Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:10px;color:#1C1C1E;">${code}</span>
    </div>
    <p style="font-size:12.5px;line-height:1.6;color:#6E6E73;margin:0;">
      提示：注册成功后，<strong>《指板光》吉他 App（app.031988.xyz）与《词海擂台》（pk.031988.xyz）账号自动互通</strong>。如非本人操作，请忽略此邮件。
    </p>
    <hr style="border:none;border-top:1px solid #E5E5EA;margin:18px 0;" />
    <div style="font-size:11.5px;color:#8E8E93;">
      河北省邢台市临城县 · 佳茵乐器（微信 Flining1990 / 电话 15227661566）
    </div>
  </div>
</body>
</html>`.trim();

  const text = `【佳茵乐器】您的${purposeTitle}为：${code}（10分钟内有效）。注册后《指板光》与《词海擂台》账号自动互通。如非本人操作请忽略。`;

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [email],
        subject: `【佳茵乐器】${purposeTitle}：${code}`,
        html,
        text,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text().catch(() => '');
      console.error(
        JSON.stringify({ event: 'resend_send_failed', status: resendRes.status, body: errText.slice(0, 400) })
      );
      // Roll back stored code so user isn't blocked by cooldown if Resend rejected config
      await db.prepare('DELETE FROM email_verification_codes WHERE id = ?').bind(codeId).run();
      let friendly = `发信失败（HTTP ${resendRes.status}），请稍后重试`;
      if (resendRes.status === 403) {
        friendly = '发信域名尚未在 Resend 验证完成，请站长检查 031988.xyz 域名 DNS 验证状态';
      } else if (resendRes.status === 401) {
        friendly = 'Resend API Key 无效，请站长检查 Cloudflare 密钥配置';
      }
      return { ok: false, status: 502, error: friendly };
    }

    return { ok: true, status: 200 };
  } catch (err) {
    console.error(JSON.stringify({ event: 'resend_fetch_err', error: String(err) }));
    await db.prepare('DELETE FROM email_verification_codes WHERE id = ?').bind(codeId).run();
    return { ok: false, status: 502, error: '连接邮件服务器失败，请稍后重试' };
  }
}

export async function verifyAndConsumeEmailCode(
  db: D1DatabaseLike,
  email: string,
  purpose: 'register' | 'login' | 'reset',
  rawCode: string
): Promise<{ ok: boolean; error?: string }> {
  const code = (rawCode || '').replace(/\D/g, '').slice(0, 6);
  if (code.length !== 6) {
    return { ok: false, error: '请输入邮箱收到的 6 位数字验证码' };
  }

  const row = await db
    .prepare(
      `SELECT id, code_hash, expires_at, attempts, used
       FROM email_verification_codes
       WHERE email = ? AND purpose = ? AND used = 0
       ORDER BY created_at DESC LIMIT 1`
    )
    .bind(email, purpose)
    .first<{ id: string; code_hash: string; expires_at: string; attempts: number; used: number }>();

  if (!row) {
    return { ok: false, error: '请先点击「获取验证码」查收邮件' };
  }

  if (Date.parse(row.expires_at) < Date.now()) {
    return { ok: false, error: '验证码已过期（10 分钟有效），请重新获取' };
  }

  if ((Number(row.attempts) || 0) >= MAX_VERIFY_ATTEMPTS) {
    return { ok: false, error: '该验证码错误次数过多，请重新获取新验证码' };
  }

  const candidateHash = await sha256Hex(`${email}:${purpose}:${code}`);
  if (!timingSafeEqualHex(candidateHash, row.code_hash)) {
    await db
      .prepare('UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = ?')
      .bind(row.id)
      .run();
    return { ok: false, error: '验证码不正确，请核对邮件中的 6 位数字' };
  }

  await db
    .prepare('UPDATE email_verification_codes SET used = 1 WHERE id = ?')
    .bind(row.id)
    .run();

  return { ok: true };
}
