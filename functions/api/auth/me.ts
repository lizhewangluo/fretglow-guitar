import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../server/d1Types';
import {
  buildSsoSetCookie,
  extractSessionToken,
  getSessionUser,
  loadGrowthPolicy,
  serializePublicUser,
  type UnifiedUserRow,
} from '../../../server/authHelpers';

export const onRequestGet = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const policy = await loadGrowthPolicy(context.env.DB);
    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse(
        {
          ok: true,
          authenticated: false,
          user: null,
          policy: {
            dailyFreeRevives: policy.dailyFreeRevives,
            referralBonusDays: policy.referralBonusDays,
            ambassadorThreshold: policy.ambassadorThreshold,
          },
        },
        200,
        context.request
      );
    }

    // Refresh SSO cookie so switching subdomains keeps session alive seamlessly
    const setCookie = buildSsoSetCookie(session.token, context.request, context.env, false);

    return jsonResponse(
      {
        ok: true,
        authenticated: true,
        token: session.token,
        user: serializePublicUser(session.user, policy),
        policy: {
          dailyFreeRevives: policy.dailyFreeRevives,
          referralBonusDays: policy.referralBonusDays,
          ambassadorThreshold: policy.ambassadorThreshold,
        },
      },
      200,
      context.request,
      { 'Set-Cookie': setCookie }
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'auth_me_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '获取账号状态失败' }, 500, context.request);
  }
};

export const onRequestPost = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      action?: 'logout' | 'update_profile' | 'bind_student_class';
      displayName?: string;
      wechatId?: string;
      phone?: string;
      classCode?: string;
    };

    if (body.action === 'logout') {
      const token = extractSessionToken(context.request);
      if (token) {
        await context.env.DB.prepare('DELETE FROM user_sessions WHERE token = ?')
          .bind(token)
          .run();
      }
      const clearCookie = buildSsoSetCookie('', context.request, context.env, true);
      return jsonResponse({ ok: true, loggedOut: true }, 200, context.request, {
        'Set-Cookie': clearCookie,
      });
    }

    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号' }, 401, context.request);
    }

    if (body.action === 'update_profile') {
      const nextName = (body.displayName || '').trim().slice(0, 40) || session.user.display_name;
      const nextWechat =
        body.wechatId !== undefined
          ? body.wechatId.trim().slice(0, 48)
          : session.user.wechat_id;
      const nextPhone =
        body.phone !== undefined
          ? body.phone.replace(/\D/g, '').slice(0, 15)
          : session.user.phone;
      const nowIso = new Date().toISOString();

      await context.env.DB.prepare(
        `UPDATE unified_users
         SET display_name = ?, wechat_id = ?, phone = ?, updated_at = ?
         WHERE user_id = ?`
      )
        .bind(nextName, nextWechat, nextPhone, nowIso, session.user.user_id)
        .run();

      const fresh = await context.env.DB.prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(session.user.user_id)
        .first<UnifiedUserRow>();
      const policy = await loadGrowthPolicy(context.env.DB);
      return jsonResponse(
        {
          ok: true,
          user: fresh ? serializePublicUser(fresh, policy) : null,
        },
        200,
        context.request
      );
    }

    if (body.action === 'bind_student_class') {
      const code = (body.classCode || '').trim().toUpperCase().slice(0, 32);
      if (!code) {
        return jsonResponse({ ok: false, error: '请输入佳茵班级口令' }, 400, context.request);
      }
      const policy = await loadGrowthPolicy(context.env.DB);
      const isFriendCode = policy.friendPasscodes.includes(code);
      const valid =
        code === 'JIAYIN2026' ||
        isFriendCode ||
        Boolean(
          await context.env.DB.prepare('SELECT id FROM homework_assignments WHERE class_code = ? LIMIT 1')
            .bind(code)
            .first<{ id: string }>()
        );
      if (!valid) {
        return jsonResponse({ ok: false, error: '班级口令不存在，请联系佳茵老师核对' }, 400, context.request);
      }
      const nowIso = new Date().toISOString();
      // Security fix: public homework class code (JIAYIN2026) binds homework class ONLY — does NOT freely grant paid Pro VIP.
      // Secret teacher friend passcodes still grant friend status.
      await context.env.DB.prepare(
        `UPDATE unified_users
         SET student_class_code = ?,
             is_friend = CASE WHEN ? = 1 THEN 1 ELSE is_friend END,
             friend_status = CASE WHEN ? = 1 THEN 'approved' ELSE friend_status END,
             unlocked_all_pk = CASE WHEN ? = 1 THEN 1 ELSE unlocked_all_pk END,
             updated_at = ?
         WHERE user_id = ?`
      )
        .bind(code, isFriendCode ? 1 : 0, isFriendCode ? 1 : 0, isFriendCode ? 1 : 0, nowIso, session.user.user_id)
        .run();
      const fresh = await context.env.DB.prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(session.user.user_id)
        .first<UnifiedUserRow>();
      return jsonResponse(
        { ok: true, user: fresh ? serializePublicUser(fresh, policy) : null },
        200,
        context.request
      );
    }

    return jsonResponse({ ok: false, error: '未知操作' }, 400, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'auth_me_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '操作失败' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
