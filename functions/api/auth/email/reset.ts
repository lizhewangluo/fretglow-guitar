import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../../server/d1Types';
import {
  createUserSession,
  loadGrowthPolicy,
  serializePublicUser,
  type UnifiedUserRow,
} from '../../../../server/authHelpers';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  verifyAndConsumeEmailCode,
} from '../../../../server/emailAuthHelpers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      email?: string;
      code?: string;
      newPassword?: string;
      sourceApp?: string;
    };

    const email = normalizeEmail(body.email || '');
    const code = (body.code || '').trim();
    const newPassword = (body.newPassword || '').trim();
    const sourceApp = (body.sourceApp || 'web').trim().slice(0, 32);

    if (!isValidEmail(email)) {
      return jsonResponse({ ok: false, error: '请输入有效的邮箱地址' }, 400, context.request);
    }
    if (newPassword.length < 6 || newPassword.length > 64) {
      return jsonResponse({ ok: false, error: '新密码需为 6～64 位字符' }, 400, context.request);
    }

    const db = context.env.DB;
    const user = await db
      .prepare('SELECT * FROM unified_users WHERE lower(email) = ?')
      .bind(email)
      .first<UnifiedUserRow>();
    if (!user) {
      return jsonResponse({ ok: false, error: '该邮箱尚未注册' }, 404, context.request);
    }

    const codeCheck = await verifyAndConsumeEmailCode(db, email, 'reset', code);
    if (!codeCheck.ok) {
      return jsonResponse({ ok: false, error: codeCheck.error }, 400, context.request);
    }

    const nextHash = await hashPassword(newPassword);
    const nowIso = new Date().toISOString();
    await db
      .prepare(
        `UPDATE unified_users
         SET password_hash = ?, email_verified = 1, last_login_at = ?, updated_at = ?
         WHERE user_id = ?`
      )
      .bind(nextHash, nowIso, nowIso, user.user_id)
      .run();

    // Invalidate old sessions for security after password reset
    await db.prepare('DELETE FROM user_sessions WHERE user_id = ?').bind(user.user_id).run();

    const freshUser = await db
      .prepare('SELECT * FROM unified_users WHERE user_id = ?')
      .bind(user.user_id)
      .first<UnifiedUserRow>();
    const policy = await loadGrowthPolicy(db);
    const { token, setCookie } = await createUserSession(
      db,
      user.user_id,
      sourceApp,
      context.request,
      context.env
    );

    return jsonResponse(
      {
        ok: true,
        reset: true,
        token,
        user: serializePublicUser(freshUser || user, policy),
      },
      200,
      context.request,
      { 'Set-Cookie': setCookie }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'email_reset_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '重置密码失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
