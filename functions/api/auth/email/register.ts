import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../../server/d1Types';
import {
  applyReferralCredit,
  createUserSession,
  generateUniqueInviteCode,
  loadGrowthPolicy,
  randomHex,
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
      password?: string;
      displayName?: string;
      wechatId?: string;
      refCode?: string;
      sourceApp?: string;
    };

    const email = normalizeEmail(body.email || '');
    const code = (body.code || '').trim();
    const password = (body.password || '').trim();
    const rawName = (body.displayName || '').trim().slice(0, 40);
    const rawWechat = (body.wechatId || '').trim().slice(0, 48);
    const refCode = (body.refCode || '').trim().toUpperCase().slice(0, 16);
    const sourceApp = (body.sourceApp || 'web').trim().slice(0, 32);

    if (!isValidEmail(email)) {
      return jsonResponse({ ok: false, error: '请输入有效的邮箱地址' }, 400, context.request);
    }
    if (password.length < 6 || password.length > 64) {
      return jsonResponse({ ok: false, error: '请设置 6～64 位登录密码' }, 400, context.request);
    }

    const db = context.env.DB;
    const exists = await db
      .prepare('SELECT user_id FROM unified_users WHERE lower(email) = ?')
      .bind(email)
      .first<{ user_id: string }>();
    if (exists) {
      return jsonResponse(
        { ok: false, error: '该邮箱已注册，请直接使用密码登录' },
        409,
        context.request
      );
    }

    const codeCheck = await verifyAndConsumeEmailCode(db, email, 'register', code);
    if (!codeCheck.ok) {
      return jsonResponse({ ok: false, error: codeCheck.error }, 400, context.request);
    }

    const policy = await loadGrowthPolicy(db);
    const passwordHash = await hashPassword(password);
    const userId = `u_${randomHex(10)}`;
    const inviteCode = await generateUniqueInviteCode(db);
    const nowIso = new Date().toISOString();
    const defaultName = rawName || email.split('@')[0].slice(0, 18) || '佳茵学员';

    await db
      .prepare(
        `INSERT INTO unified_users (
          user_id, display_name, email, email_verified, password_hash, wechat_id,
          provider, invite_code, created_at, last_login_at, updated_at
        ) VALUES (?, ?, ?, 1, ?, ?, 'email', ?, ?, ?, ?)`
      )
      .bind(
        userId,
        defaultName,
        email,
        passwordHash,
        rawWechat,
        inviteCode,
        nowIso,
        nowIso,
        nowIso
      )
      .run();

    let referralApplied = false;
    if (refCode) {
      referralApplied = await applyReferralCredit(db, userId, refCode, policy);
    }

    const freshUser = await db
      .prepare('SELECT * FROM unified_users WHERE user_id = ?')
      .bind(userId)
      .first<UnifiedUserRow>();
    if (!freshUser) {
      return jsonResponse({ ok: false, error: '注册建档异常，请重试' }, 500, context.request);
    }

    const { token, setCookie } = await createUserSession(
      db,
      userId,
      sourceApp,
      context.request,
      context.env
    );

    return jsonResponse(
      {
        ok: true,
        isNewUser: true,
        referralApplied,
        token,
        user: serializePublicUser(freshUser, policy),
      },
      200,
      context.request,
      { 'Set-Cookie': setCookie }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'email_register_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '注册失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
