import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../server/d1Types';
import {
  applyReferralCredit,
  createUserSession,
  generateUniqueInviteCode,
  loadGrowthPolicy,
  randomHex,
  type UnifiedUserRow,
} from '../../../server/authHelpers';

function safeReturnUrl(raw: string): string {
  try {
    const u = new URL(raw);
    const h = u.hostname.toLowerCase();
    if (
      h === '031988.xyz' ||
      h.endsWith('.031988.xyz') ||
      h.endsWith('.edgeone.dev') ||
      h.endsWith('.pages.dev') ||
      h === 'localhost'
    ) {
      return u.toString();
    }
  } catch {
    /* ignore */
  }
  return 'https://pk.031988.xyz/';
}

function encodeState(payload: { returnTo: string; ref: string; sourceApp: string }): string {
  const json = JSON.stringify(payload);
  return btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function decodeState(raw: string): { returnTo: string; ref: string; sourceApp: string } {
  try {
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const json = decodeURIComponent(escape(atob(b64 + pad)));
    const parsed = JSON.parse(json) as Partial<{
      returnTo: string;
      ref: string;
      sourceApp: string;
    }>;
    return {
      returnTo: safeReturnUrl(parsed.returnTo || 'https://pk.031988.xyz/'),
      ref: (parsed.ref || '').trim().toUpperCase().slice(0, 16),
      sourceApp: (parsed.sourceApp || 'wechat-oauth').slice(0, 32),
    };
  } catch {
    return { returnTo: 'https://pk.031988.xyz/', ref: '', sourceApp: 'wechat-oauth' };
  }
}

export const onRequestGet = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  const url = new URL(context.request.url);
  const action = (url.searchParams.get('action') || '').trim();
  const code = (url.searchParams.get('code') || '').trim();
  const appId = (context.env.WECHAT_APP_ID || '').trim();
  const appSecret = (context.env.WECHAT_APP_SECRET || '').trim();
  const oauthType = (context.env.WECHAT_OAUTH_TYPE || 'mp').trim().toLowerCase();
  const configured = Boolean(appId && appSecret);

  // 1. Status probe for frontend dual-mode button
  if (action === 'status' || (!action && !code)) {
    return jsonResponse(
      {
        ok: true,
        configured,
        mode: configured ? (oauthType === 'open' ? 'open' : 'mp') : 'quick',
      },
      200,
      context.request
    );
  }

  // 2. Start Official WeChat OAuth 2.0 Redirect
  if (action === 'start') {
    const returnTo = safeReturnUrl(url.searchParams.get('returnTo') || 'https://pk.031988.xyz/');
    const ref = (url.searchParams.get('ref') || '').trim().toUpperCase().slice(0, 16);
    const sourceApp = (url.searchParams.get('sourceApp') || 'web').trim().slice(0, 32);

    if (!configured) {
      return jsonResponse(
        {
          ok: false,
          configured: false,
          mode: 'quick',
          error: '尚未配置微信服务号/开放平台 AppID，请使用微信快捷授权登录',
        },
        200,
        context.request
      );
    }

    const callbackUrl = `${url.origin}/api/auth/wechat`;
    const state = encodeState({ returnTo, ref, sourceApp });
    const ua = context.request.headers.get('User-Agent') || '';
    const isWeChatBrowser = /MicroMessenger/i.test(ua);

    const authUrl =
      oauthType === 'open' && !isWeChatBrowser
        ? `https://open.weixin.qq.com/connect/qrconnect?appid=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&scope=snsapi_login&state=${encodeURIComponent(state)}#wechat_redirect`
        : `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(callbackUrl)}&response_type=code&scope=snsapi_userinfo&state=${encodeURIComponent(state)}#wechat_redirect`;

    return Response.redirect(authUrl, 302);
  }

  // 3. Official WeChat OAuth 2.0 Callback (?code=...&state=...)
  if (code) {
    const st = decodeState(url.searchParams.get('state') || '');
    if (!configured || !context.env.DB) {
      const failUrl = new URL(st.returnTo);
      failUrl.searchParams.set('auth_err', 'wechat_not_configured');
      return Response.redirect(failUrl.toString(), 302);
    }

    try {
      const tokenRes = await fetch(
        `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`
      );
      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        openid?: string;
        unionid?: string;
        errmsg?: string;
      };
      if (!tokenData.access_token || !tokenData.openid) {
        const failUrl = new URL(st.returnTo);
        failUrl.searchParams.set('auth_err', tokenData.errmsg || 'wechat_token_failed');
        return Response.redirect(failUrl.toString(), 302);
      }

      let nickname = '微信玩家';
      let avatarUrl = '';
      try {
        const infoRes = await fetch(
          `https://api.weixin.qq.com/sns/userinfo?access_token=${encodeURIComponent(tokenData.access_token)}&openid=${encodeURIComponent(tokenData.openid)}&lang=zh_CN`
        );
        const info = (await infoRes.json()) as { nickname?: string; headimgurl?: string };
        if (info.nickname) nickname = info.nickname.trim().slice(0, 40);
        if (info.headimgurl) avatarUrl = info.headimgurl.replace(/^http:\/\//, 'https://');
      } catch {
        /* ignore userinfo error */
      }

      const db = context.env.DB;
      const policy = await loadGrowthPolicy(db);
      const nowIso = new Date().toISOString();

      const existing = await db
        .prepare('SELECT * FROM unified_users WHERE wechat_openid = ?')
        .bind(tokenData.openid)
        .first<UnifiedUserRow>();

      let userId: string;
      let isNewUser = false;

      if (existing) {
        userId = existing.user_id;
        await db
          .prepare(
            `UPDATE unified_users
             SET display_name = ?, avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
                 wechat_unionid = CASE WHEN ? != '' THEN ? ELSE wechat_unionid END,
                 last_login_at = ?, updated_at = ?
             WHERE user_id = ?`
          )
          .bind(
            nickname || existing.display_name,
            avatarUrl,
            avatarUrl,
            tokenData.unionid || '',
            tokenData.unionid || '',
            nowIso,
            nowIso,
            userId
          )
          .run();
      } else {
        isNewUser = true;
        userId = `u_${randomHex(10)}`;
        const inviteCode = await generateUniqueInviteCode(db);
        await db
          .prepare(
            `INSERT INTO unified_users (
              user_id, display_name, wechat_openid, wechat_unionid, avatar_url,
              provider, invite_code, created_at, last_login_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'wechat_oauth', ?, ?, ?, ?)`
          )
          .bind(
            userId,
            nickname,
            tokenData.openid,
            tokenData.unionid || '',
            avatarUrl,
            inviteCode,
            nowIso,
            nowIso,
            nowIso
          )
          .run();
      }

      if (isNewUser && st.ref) {
        await applyReferralCredit(db, userId, st.ref, policy);
      }

      const { token, setCookie } = await createUserSession(
        db,
        userId,
        st.sourceApp,
        context.request,
        context.env
      );

      const target = new URL(st.returnTo);
      target.searchParams.set('sso', token);
      return new Response(null, {
        status: 302,
        headers: {
          Location: target.toString(),
          'Set-Cookie': setCookie,
          'Cache-Control': 'no-store',
        },
      });
    } catch (err) {
      console.error(JSON.stringify({ event: 'wechat_oauth_err', error: String(err) }));
      const failUrl = new URL(st.returnTo);
      failUrl.searchParams.set('auth_err', 'wechat_oauth_exception');
      return Response.redirect(failUrl.toString(), 302);
    }
  }

  return jsonResponse({ ok: false, error: '无效请求' }, 400, context.request);
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
