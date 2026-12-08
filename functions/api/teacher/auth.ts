import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../server/d1Types';
import {
  checkD1Lockout,
  clearD1AuthLimit,
  createTeacherSession,
  destroyTeacherSession,
  getTeacherAuthConfig,
  getTeacherOwnerEmail,
  isTeacherAuthorizedAsync,
  recordD1AuthFailure,
  setTeacherPassword,
  verifyTeacherSecret,
} from '../../../server/teacherAuth';
import { createAndSendEmailCode, verifyAndConsumeEmailCode } from '../../../server/emailAuthHelpers';

function maskEmail(email: string): string {
  const idx = email.indexOf('@');
  if (idx <= 2) return email;
  return `${email.slice(0, 2)}***${email.slice(idx)}`;
}

export const onRequestGet = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  try {
    const db = context.env.DB;
    const authenticated = await isTeacherAuthorizedAsync(context.request, context.env);
    const cfg = await getTeacherAuthConfig(db);
    const hasCustomSecret = Boolean(cfg?.password_hash || (context.env.TEACHER_ADMIN_PIN || '').trim());
    const ownerEmail = await getTeacherOwnerEmail(db);

    return jsonResponse(
      {
        ok: true,
        authenticated,
        needsPasswordChange: authenticated && !hasCustomSecret,
        hasEmailBackup: Boolean((context.env.RESEND_API_KEY || '').trim() && ownerEmail),
        ownerEmailMasked: maskEmail(ownerEmail),
      },
      200,
      context.request
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'teacher_auth_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '检查管理员会话失败' }, 500, context.request);
  }
};

export const onRequestPost = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  const db = context.env.DB;
  const ip = context.request.headers.get('CF-Connecting-IP') || 'unknown';
  const bucket = `teacher_login:${ip}`;

  try {
    const body = (await context.request.json()) as {
      action?: 'login' | 'logout' | 'change_password' | 'send_owner_code' | 'login_email_code';
      password?: string;
      newPassword?: string;
      code?: string;
      ownerEmail?: string;
    };

    const action = body.action || 'login';

    if (action === 'logout') {
      const clearCookie = await destroyTeacherSession(db, context.request, context.env);
      return jsonResponse({ ok: true, loggedOut: true }, 200, context.request, {
        'Set-Cookie': clearCookie,
      });
    }

    if (action === 'change_password') {
      const authed = await isTeacherAuthorizedAsync(context.request, context.env);
      if (!authed) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }
      const nextPwd = (body.newPassword || '').trim();
      if (nextPwd.length < 6 || nextPwd.length > 64) {
        return jsonResponse({ ok: false, error: '新管理密码需为 6–64 位字符' }, 400, context.request);
      }
      if (nextPwd.toUpperCase() === 'JIAYIN8888') {
        return jsonResponse({ ok: false, error: '请勿继续使用弱初始口令，请设置专属强密码' }, 400, context.request);
      }
      await setTeacherPassword(db, nextPwd, body.ownerEmail);
      return jsonResponse({ ok: true, message: '管理员密码已加密更新，旧默认口令已永久作废' }, 200, context.request);
    }

    // Lockout check before login/code attempts
    const lock = await checkD1Lockout(db, bucket);
    if (lock.locked) {
      return jsonResponse(
        { ok: false, error: `尝试次数过多，请 ${Math.ceil(lock.retryAfterSec / 60)} 分钟后再试` },
        429,
        context.request
      );
    }

    if (action === 'send_owner_code') {
      const ownerEmail = await getTeacherOwnerEmail(db);
      const sendRes = await createAndSendEmailCode(db, context.env, ownerEmail, 'login');
      if (!sendRes.ok) {
        return jsonResponse(
          { ok: false, error: sendRes.error || '验证码发送失败', cooldownSec: sendRes.cooldownSec },
          sendRes.status,
          context.request
        );
      }
      return jsonResponse(
        {
          ok: true,
          message: `6 位管理员验证码已发至校长邮箱 ${maskEmail(ownerEmail)}`,
          cooldownSec: 60,
        },
        200,
        context.request
      );
    }

    if (action === 'login_email_code') {
      const ownerEmail = await getTeacherOwnerEmail(db);
      const code = (body.code || '').trim();
      const check = await verifyAndConsumeEmailCode(db, ownerEmail, 'login', code);
      if (!check.ok) {
        await recordD1AuthFailure(db, bucket, 5, 900, 900);
        return jsonResponse({ ok: false, error: check.error || '验证码错误' }, 401, context.request);
      }
      await clearD1AuthLimit(db, bucket);
      const sess = await createTeacherSession(db, context.request, context.env, 'owner_email');
      const cfg = await getTeacherAuthConfig(db);
      const hasCustomSecret = Boolean(cfg?.password_hash || (context.env.TEACHER_ADMIN_PIN || '').trim());
      return jsonResponse(
        { ok: true, authenticated: true, token: sess.token, needsPasswordChange: !hasCustomSecret },
        200,
        context.request,
        { 'Set-Cookie': sess.setCookie }
      );
    }

    // Default: password login
    const password = (body.password || '').trim();
    const verified = await verifyTeacherSecret(db, context.env, password);
    if (!verified.valid) {
      const fail = await recordD1AuthFailure(db, bucket, 5, 900, 900);
      return jsonResponse(
        {
          ok: false,
          error: fail.locked
            ? '密码错误次数过多，已锁定 15 分钟（可用校长邮箱验证码登录）'
            : `管理员密码不正确（还剩 ${fail.remaining} 次机会）`,
        },
        401,
        context.request
      );
    }

    await clearD1AuthLimit(db, bucket);
    const sess = await createTeacherSession(db, context.request, context.env, 'password');
    return jsonResponse(
      {
        ok: true,
        authenticated: true,
        token: sess.token,
        needsPasswordChange: verified.needsPasswordChange,
      },
      200,
      context.request,
      { 'Set-Cookie': sess.setCookie }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'teacher_auth_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '登录失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
