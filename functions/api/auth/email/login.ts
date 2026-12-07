import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../../server/d1Types';
import {
  createUserSession,
  loadGrowthPolicy,
  serializePublicUser,
  type UnifiedUserRow,
} from '../../../../server/authHelpers';
import {
  isValidEmail,
  normalizeEmail,
  verifyAndConsumeEmailCode,
  verifyPassword,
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
      password?: string;
      code?: string;
      sourceApp?: string;
    };

    const email = normalizeEmail(body.email || '');
    const password = (body.password || '').trim();
    const code = (body.code || '').trim();
    const sourceApp = (body.sourceApp || 'web').trim().slice(0, 32);

    if (!isValidEmail(email)) {
      return jsonResponse({ ok: false, error: '请输入有效的邮箱地址' }, 400, context.request);
    }

    const db = context.env.DB;
    const user = await db
      .prepare('SELECT * FROM unified_users WHERE lower(email) = ?')
      .bind(email)
      .first<UnifiedUserRow>();

    if (!user) {
      return jsonResponse(
        { ok: false, error: '该邮箱尚未注册，请先切换「邮箱注册」' },
        404,
        context.request
      );
    }

    if (code) {
      const codeCheck = await verifyAndConsumeEmailCode(db, email, 'login', code);
      if (!codeCheck.ok) {
        return jsonResponse({ ok: false, error: codeCheck.error }, 401, context.request);
      }
    } else if (password) {
      const okPwd = await verifyPassword(password, user.password_hash || '');
      if (!okPwd) {
        return jsonResponse(
          { ok: false, error: '邮箱或密码不正确，可点击「忘记密码」通过邮箱重置' },
          401,
          context.request
        );
      }
    } else {
      return jsonResponse({ ok: false, error: '请输入密码或邮箱验证码' }, 400, context.request);
    }

    const nowIso = new Date().toISOString();
    await db
      .prepare('UPDATE unified_users SET last_login_at = ?, updated_at = ? WHERE user_id = ?')
      .bind(nowIso, nowIso, user.user_id)
      .run();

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
        token,
        user: serializePublicUser(freshUser || user, policy),
      },
      200,
      context.request,
      { 'Set-Cookie': setCookie }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'email_login_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '登录失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
