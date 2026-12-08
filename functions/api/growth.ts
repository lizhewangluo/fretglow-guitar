import {
  jsonResponse,
  optionsResponse,
  type CloudDbEnv,
} from '../../server/d1Types';
import { isTeacherAuthorizedAsync } from '../../server/teacherAuth';
import {
  beijingDateStr,
  computeReviveStatus,
  getSessionUser,
  loadGrowthPolicy,
  serializePublicUser,
  type UnifiedUserRow,
} from '../../server/authHelpers';

export const onRequestGet = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const url = new URL(context.request.url);
    const db = context.env.DB;
    const policy = await loadGrowthPolicy(db);

    if (url.searchParams.get('admin') === '1') {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }
      const rowsRes = await db
        .prepare(
          `SELECT * FROM unified_users
           ORDER BY CASE WHEN friend_status = 'pending' THEN 0 ELSE 1 END,
                    invited_count DESC,
                    last_login_at DESC
           LIMIT 120`
        )
        .all<UnifiedUserRow>();
      const rows = rowsRes.results || [];
      const users = rows.map((r) => serializePublicUser(r, policy));

      const stats = {
        totalUsers: rows.length,
        friendCount: rows.filter((r) => Number(r.is_friend) === 1).length,
        pendingCount: rows.filter((r) => r.friend_status === 'pending' && Number(r.is_friend) !== 1).length,
        ambassadorCount: rows.filter(
          (r) => Number(r.ambassador_level) >= 1 || Number(r.invited_count) >= policy.ambassadorThreshold
        ).length,
        totalReferrals: rows.reduce((s, r) => s + (Number(r.invited_count) || 0), 0),
        totalShares: rows.reduce((s, r) => s + (Number(r.total_shares) || 0), 0),
        totalRevives: rows.reduce((s, r) => s + (Number(r.total_revives) || 0), 0),
      };

      return jsonResponse({ ok: true, users, stats, policy }, 200, context.request);
    }

    return jsonResponse(
      {
        ok: true,
        policy: {
          dailyFreeRevives: policy.dailyFreeRevives,
          shareUnlocksDailyUnlimited: policy.shareUnlocksDailyUnlimited,
          referralBonusDays: policy.referralBonusDays,
          ambassadorThreshold: policy.ambassadorThreshold,
        },
      },
      200,
      context.request
    );
  } catch (err) {
    console.error(JSON.stringify({ event: 'growth_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '加载裂变数据失败' }, 500, context.request);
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
    const db = context.env.DB;
    const policy = await loadGrowthPolicy(db);
    const body = (await context.request.json()) as {
      action?: string;
      code?: string;
      wechatId?: string;
      userId?: string;
      isFriend?: boolean;
      consumeReviveNow?: boolean;
      friendPasscodes?: string[];
      dailyFreeRevives?: number;
      shareUnlocksDailyUnlimited?: boolean;
      referralBonusDays?: number;
      ambassadorThreshold?: number;
    };

    const action = (body.action || '').trim();
    const nowIso = new Date().toISOString();

    // --- Teacher Admin Actions ---
    if (action === 'admin_set_friend') {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }
      const targetId = (body.userId || '').trim();
      if (!targetId) {
        return jsonResponse({ ok: false, error: '缺少 userId' }, 400, context.request);
      }
      const nextFriend = body.isFriend ? 1 : 0;
      const nextStatus = body.isFriend ? 'approved' : 'none';
      const nextUnlock = body.isFriend ? 1 : 0;
      await db
        .prepare(
          `UPDATE unified_users
           SET is_friend = ?, friend_status = ?, unlocked_all_pk = CASE WHEN ? = 1 THEN 1 ELSE unlocked_all_pk END, updated_at = ?
           WHERE user_id = ?`
        )
        .bind(nextFriend, nextStatus, nextUnlock, nowIso, targetId)
        .run();
      const updated = await db
        .prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(targetId)
        .first<UnifiedUserRow>();
      return jsonResponse(
        { ok: true, user: updated ? serializePublicUser(updated, policy) : null },
        200,
        context.request
      );
    }

    if (action === 'admin_update_policy') {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }
      const codes = Array.isArray(body.friendPasscodes)
        ? body.friendPasscodes.map((c) => String(c).trim().toUpperCase()).filter(Boolean).slice(0, 30)
        : policy.friendPasscodes;
      const dailyFree = Math.max(0, Math.min(20, Math.round(Number(body.dailyFreeRevives ?? policy.dailyFreeRevives))));
      const shareUnlocks =
        body.shareUnlocksDailyUnlimited !== undefined
          ? body.shareUnlocksDailyUnlimited
            ? 1
            : 0
          : policy.shareUnlocksDailyUnlimited
            ? 1
            : 0;
      const bonusDays = Math.max(1, Math.min(30, Math.round(Number(body.referralBonusDays ?? policy.referralBonusDays))));
      const threshold = Math.max(1, Math.min(20, Math.round(Number(body.ambassadorThreshold ?? policy.ambassadorThreshold))));

      await db
        .prepare(
          `INSERT INTO growth_config_kv (
            id, friend_passcodes_json, daily_free_revives, share_unlocks_daily_unlimited,
            referral_bonus_days, ambassador_threshold, updated_at
          ) VALUES ('default', ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            friend_passcodes_json = excluded.friend_passcodes_json,
            daily_free_revives = excluded.daily_free_revives,
            share_unlocks_daily_unlimited = excluded.share_unlocks_daily_unlimited,
            referral_bonus_days = excluded.referral_bonus_days,
            ambassador_threshold = excluded.ambassador_threshold,
            updated_at = excluded.updated_at`
        )
        .bind(JSON.stringify(codes), dailyFree, shareUnlocks, bonusDays, threshold, nowIso)
        .run();

      const freshPolicy = await loadGrowthPolicy(db);
      return jsonResponse({ ok: true, policy: freshPolicy }, 200, context.request);
    }

    // --- Authenticated Player Actions ---
    const session = await getSessionUser(db, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录佳茵统一账号' }, 401, context.request);
    }
    const u = session.user;
    const today = beijingDateStr();

    if (action === 'verify_friend_code') {
      const cleaned = (body.code || '').trim().toUpperCase();
      if (!cleaned) {
        return jsonResponse({ ok: false, error: '请输入冯老师发送的好友口令' }, 400, context.request);
      }
      if (!policy.friendPasscodes.includes(cleaned)) {
        return jsonResponse(
          { ok: false, error: '口令不对哦～请加冯立宁老师微信 Flining1990 免费领取好友口令' },
          400,
          context.request
        );
      }
      await db
        .prepare(
          `UPDATE unified_users
           SET is_friend = 1, friend_status = 'approved', unlocked_all_pk = 1, updated_at = ?
           WHERE user_id = ?`
        )
        .bind(nowIso, u.user_id)
        .run();
      const fresh = await db
        .prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(u.user_id)
        .first<UnifiedUserRow>();
      return jsonResponse(
        {
          ok: true,
          approved: true,
          user: fresh ? serializePublicUser(fresh, policy) : null,
        },
        200,
        context.request
      );
    }

    if (action === 'apply_friend') {
      const wechatId = (body.wechatId || u.wechat_id || '').trim().slice(0, 48);
      if (!wechatId) {
        return jsonResponse({ ok: false, error: '请填写您的微信号，方便冯老师核对通过' }, 400, context.request);
      }
      await db
        .prepare(
          `UPDATE unified_users
           SET wechat_id = CASE WHEN wechat_id = '' THEN ? ELSE wechat_id END,
               friend_status = CASE WHEN is_friend = 1 THEN 'approved' ELSE 'pending' END,
               friend_applied_wechat = ?,
               friend_applied_at = ?,
               updated_at = ?
           WHERE user_id = ?`
        )
        .bind(wechatId, wechatId, nowIso, nowIso, u.user_id)
        .run();
      const fresh = await db
        .prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(u.user_id)
        .first<UnifiedUserRow>();
      return jsonResponse(
        {
          ok: true,
          pending: true,
          user: fresh ? serializePublicUser(fresh, policy) : null,
        },
        200,
        context.request
      );
    }

    if (action === 'consume_revive') {
      const status = computeReviveStatus(u, policy);
      if (!status.canInstantRevive) {
        return jsonResponse(
          {
            ok: true,
            allowed: false,
            gate: status.gate,
            user: serializePublicUser(u, policy),
          },
          200,
          context.request
        );
      }

      const prevToday = u.revive_day === today ? Number(u.revives_today) || 0 : 0;
      const useNewbieTicket = status.tier === 'newbie_ticket';
      const nextRevivesToday = useNewbieTicket ? prevToday : prevToday + 1;
      const nextNewbieLeft = useNewbieTicket
        ? Math.max(0, (Number(u.newbie_revive_left) || 0) - 1)
        : Number(u.newbie_revive_left) || 0;
      const nextTotalRevives = (Number(u.total_revives) || 0) + 1;

      await db
        .prepare(
          `UPDATE unified_users
           SET revive_day = ?,
               revives_today = ?,
               newbie_revive_left = ?,
               total_revives = ?,
               updated_at = ?
           WHERE user_id = ?`
        )
        .bind(today, nextRevivesToday, nextNewbieLeft, nextTotalRevives, nowIso, u.user_id)
        .run();

      const fresh = await db
        .prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(u.user_id)
        .first<UnifiedUserRow>();

      return jsonResponse(
        {
          ok: true,
          allowed: true,
          tierUsed: status.tier,
          user: fresh ? serializePublicUser(fresh, policy) : null,
        },
        200,
        context.request
      );
    }

    if (action === 'confirm_poster_share') {
      if (Number(u.is_friend) !== 1) {
        return jsonResponse(
          { ok: false, error: '请先添加冯老师微信认证好友后，再分享海报解锁今日无限复活' },
          403,
          context.request
        );
      }
      const prevToday = u.revive_day === today ? Number(u.revives_today) || 0 : 0;
      const consumeNow = body.consumeReviveNow !== false;
      const nextTotalShares = (Number(u.total_shares) || 0) + 1;
      const nextTotalRevives = (Number(u.total_revives) || 0) + (consumeNow ? 1 : 0);
      const nextRevivesToday = prevToday + (consumeNow ? 1 : 0);

      await db
        .prepare(
          `UPDATE unified_users
           SET share_unlocked_day = ?,
               total_shares = ?,
               revive_day = ?,
               revives_today = ?,
               total_revives = ?,
               updated_at = ?
           WHERE user_id = ?`
        )
        .bind(today, nextTotalShares, today, nextRevivesToday, nextTotalRevives, nowIso, u.user_id)
        .run();

      const fresh = await db
        .prepare('SELECT * FROM unified_users WHERE user_id = ?')
        .bind(u.user_id)
        .first<UnifiedUserRow>();

      return jsonResponse(
        {
          ok: true,
          unlockedToday: true,
          revived: consumeNow,
          user: fresh ? serializePublicUser(fresh, policy) : null,
        },
        200,
        context.request
      );
    }

    return jsonResponse({ ok: false, error: '未知操作类型' }, 400, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'growth_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '操作处理失败' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
