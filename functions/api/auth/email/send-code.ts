import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../../server/d1Types';
import {
  createAndSendEmailCode,
  isValidEmail,
  normalizeEmail,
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
      purpose?: 'register' | 'login' | 'reset';
    };

    const email = normalizeEmail(body.email || '');
    const purpose =
      body.purpose === 'reset' || body.purpose === 'login' ? body.purpose : 'register';

    if (!isValidEmail(email)) {
      return jsonResponse(
        { ok: false, error: '请输入有效的邮箱地址（推荐使用 QQ 邮箱，如 123456@qq.com）' },
        400,
        context.request
      );
    }

    const existing = await context.env.DB.prepare(
      'SELECT user_id FROM unified_users WHERE lower(email) = ?'
    )
      .bind(email)
      .first<{ user_id: string }>();

    if (purpose === 'register' && existing) {
      return jsonResponse(
        { ok: false, error: '该邮箱已注册过账号，请切换「密码登录」或点「忘记密码」重置' },
        409,
        context.request
      );
    }

    if ((purpose === 'reset' || purpose === 'login') && !existing) {
      return jsonResponse(
        { ok: false, error: '该邮箱尚未注册，请先切换「邮箱注册」领取 6 位验证码' },
        404,
        context.request
      );
    }

    const res = await createAndSendEmailCode(context.env.DB, context.env, email, purpose);
    if (!res.ok) {
      return jsonResponse(
        { ok: false, error: res.error, cooldownSec: res.cooldownSec },
        res.status,
        context.request
      );
    }

    return jsonResponse(
      {
        ok: true,
        sent: true,
        email,
        cooldownSec: 60,
        message: '6 位验证码已发往您的邮箱（QQ 邮箱可在微信「QQ 邮箱提醒」直接查看）',
      },
      200,
      context.request
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'email_send_code_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '发送验证码失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
