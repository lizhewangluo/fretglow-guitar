import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../../server/d1Types';
import {
  applyReferralCredit,
  createUserSession,
  generateUniqueInviteCode,
  loadGrowthPolicy,
  randomHex,
  serializePublicUser,
  type UnifiedUserRow,
} from '../../../server/authHelpers';

export const onRequestPost = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      mode?: 'phone' | 'wechat' | 'student';
      phone?: string;
      wechatId?: string;
      displayName?: string;
      classCode?: string;
      refCode?: string;
      sourceApp?: string;
    };

    const mode = body.mode || 'phone';
    const rawPhone = (body.phone || '').replace(/\D/g, '').slice(0, 15);
    const rawWechat = (body.wechatId || '').trim().slice(0, 48);
    const rawClassCode = (body.classCode || '').trim().toUpperCase().slice(0, 32);
    const rawName = (body.displayName || '').trim().slice(0, 40);
    const refCode = (body.refCode || '').trim().toUpperCase().slice(0, 16);
    const sourceApp = (body.sourceApp || 'web').trim().slice(0, 32);

    if (mode === 'phone') {
      if (rawPhone.length < 7) {
        return jsonResponse({ ok: false, error: '请输入正确的手机号（至少 7 位数字）' }, 400, context.request);
      }
    } else if (mode === 'wechat') {
      if (!rawWechat && !rawName) {
        return jsonResponse({ ok: false, error: '请输入您的微信号或微信昵称' }, 400, context.request);
      }
    } else if (mode === 'student') {
      if (!rawClassCode) {
        return jsonResponse({ ok: false, error: '请输入佳茵学员班级口令（示例：JIAYIN2026）' }, 400, context.request);
      }
    }

    const db = context.env.DB;
    const policy = await loadGrowthPolicy(db);
    const nowIso = new Date().toISOString();

    let existing: UnifiedUserRow | null = null;
    if (rawPhone) {
      existing = await db
        .prepare('SELECT * FROM unified_users WHERE phone = ?')
        .bind(rawPhone)
        .first<UnifiedUserRow>();
    }
    if (!existing && rawWechat) {
      existing = await db
        .prepare('SELECT * FROM unified_users WHERE lower(wechat_id) = lower(?)')
        .bind(rawWechat)
        .first<UnifiedUserRow>();
    }
    if (!existing && mode === 'student' && rawClassCode && rawName) {
      existing = await db
        .prepare(
          'SELECT * FROM unified_users WHERE student_class_code = ? AND lower(display_name) = lower(?)'
        )
        .bind(rawClassCode, rawName)
        .first<UnifiedUserRow>();
    }

    const isStudentClassValid =
      mode === 'student' &&
      (rawClassCode === 'JIAYIN2026' ||
        policy.friendPasscodes.includes(rawClassCode) ||
        Boolean(
          await db
            .prepare('SELECT id FROM homework_assignments WHERE class_code = ? LIMIT 1')
            .bind(rawClassCode)
            .first<{ id: string }>()
        ));

    let userId: string;
    let isNewUser = false;

    if (existing) {
      userId = existing.user_id;
      const nextName = rawName || existing.display_name;
      const nextPhone = rawPhone || existing.phone;
      const nextWechat = rawWechat || existing.wechat_id;
      const nextClass = rawClassCode || existing.student_class_code;
      const nextPro = isStudentClassValid ? 1 : existing.is_pro;
      const nextFriend = isStudentClassValid ? 1 : existing.is_friend;
      const nextFriendStatus = isStudentClassValid ? 'approved' : existing.friend_status;
      const nextUnlocked = isStudentClassValid ? 1 : existing.unlocked_all_pk;

      await db
        .prepare(
          `UPDATE unified_users
           SET display_name = ?,
               phone = ?,
               wechat_id = ?,
               student_class_code = ?,
               is_pro = ?,
               is_friend = ?,
               friend_status = ?,
               unlocked_all_pk = ?,
               last_login_at = ?,
               updated_at = ?
           WHERE user_id = ?`
        )
        .bind(
          nextName,
          nextPhone,
          nextWechat,
          nextClass,
          nextPro,
          nextFriend,
          nextFriendStatus,
          nextUnlocked,
          nowIso,
          nowIso,
          userId
        )
        .run();
    } else {
      isNewUser = true;
      userId = `u_${randomHex(10)}`;
      const inviteCode = await generateUniqueInviteCode(db);
      const defaultName =
        rawName ||
        (mode === 'phone'
          ? `佳茵琴友${rawPhone.slice(-4)}`
          : mode === 'wechat'
            ? rawWechat.slice(0, 16)
            : `佳茵学员`);

      await db
        .prepare(
          `INSERT INTO unified_users (
            user_id, display_name, phone, wechat_id, provider, student_class_code,
            is_pro, is_friend, friend_status, invite_code, unlocked_all_pk,
            created_at, last_login_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          userId,
          defaultName,
          rawPhone,
          rawWechat,
          mode,
          rawClassCode,
          isStudentClassValid ? 1 : 0,
          isStudentClassValid ? 1 : 0,
          isStudentClassValid ? 'approved' : 'none',
          inviteCode,
          isStudentClassValid ? 1 : 0,
          nowIso,
          nowIso,
          nowIso
        )
        .run();
    }

    let referralApplied = false;
    if (isNewUser && refCode) {
      referralApplied = await applyReferralCredit(db, userId, refCode, policy);
    }

    const freshUser = await db
      .prepare('SELECT * FROM unified_users WHERE user_id = ?')
      .bind(userId)
      .first<UnifiedUserRow>();

    if (!freshUser) {
      return jsonResponse({ ok: false, error: '账号创建异常，请重试' }, 500, context.request);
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
        isNewUser,
        referralApplied,
        token,
        user: serializePublicUser(freshUser, policy),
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
    console.error(JSON.stringify({ event: 'auth_login_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '登录失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
