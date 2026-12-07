import { jsonResponse, optionsResponse } from '../../../server/d1Types';

/**
 * Legacy unverified phone/wechat login endpoint has been retired to guarantee
 * 100% real verified authentication (Resend 6-digit email verification + PBKDF2 password,
 * plus official WeChat OAuth when configured).
 */
export const onRequestPost = async (context: { request: Request }): Promise<Response> =>
  jsonResponse(
    {
      ok: false,
      error: '已升级为真邮箱验证码注册与加密密码登录，请刷新页面或更新至最新版 App 后使用 QQ/常用邮箱登录',
    },
    410,
    context.request
  );

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
