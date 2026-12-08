import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';
import { getSessionUser, randomHex, type UnifiedUserRow } from '../../server/authHelpers';
import { isTeacherAuthorizedAsync } from '../../server/teacherAuth';

export interface CourseRow {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  cover_badge: string;
  description: string;
  price_cents: number;
  original_price_cents: number;
  grants_pro: number;
  grants_friend: number;
  commission_type: string;
  commission_rate_bp: number;
  commission_fixed_cents: number;
  reward_points: number;
  buyer_points: number;
  sales_count: number;
  sort_order: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CourseOrderRow {
  order_no: string;
  user_id: string;
  buyer_name: string;
  buyer_contact: string;
  course_id: string;
  course_title: string;
  amount_cents: number;
  platform_fee_cents: number;
  payment_channel: string;
  payment_proof_url: string;
  buyer_note: string;
  external_trade_no: string;
  status: string;
  referrer_user_id: string;
  referrer_invite_code: string;
  commission_cents: number;
  reward_points: number;
  commission_settled: number;
  teacher_note: string;
  paid_at: string;
  confirmed_by: string;
  created_at: string;
  updated_at: string;
}

export interface RewardLedgerRow {
  id: string;
  user_id: string;
  entry_type: string;
  amount_cents: number;
  points_delta: number;
  order_no: string;
  payout_id: string;
  note: string;
  created_at: string;
}

export interface PayoutRequestRow {
  id: string;
  user_id: string;
  user_name: string;
  kind: string;
  amount_cents: number;
  points_amount: number;
  payout_method: string;
  payout_account: string;
  status: string;
  teacher_note: string;
  processed_at: string;
  created_at: string;
  updated_at: string;
}

function calcCommissionCents(course: CourseRow): number {
  if (course.commission_type === 'fixed') {
    return Math.max(0, Math.min(course.price_cents, Math.round(Number(course.commission_fixed_cents) || 0)));
  }
  const bp = Math.max(0, Math.min(5000, Math.round(Number(course.commission_rate_bp) || 0))); // cap at 50%
  return Math.round((course.price_cents * bp) / 10000);
}

function serializeCourse(r: CourseRow) {
  const commissionCents = calcCommissionCents(r);
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle || '',
    category: r.category || 'course',
    coverBadge: r.cover_badge || '',
    description: r.description || '',
    priceCents: Number(r.price_cents) || 0,
    originalPriceCents: Number(r.original_price_cents) || 0,
    grantsPro: Number(r.grants_pro) === 1,
    grantsFriend: Number(r.grants_friend) === 1,
    commissionType: r.commission_type === 'fixed' ? 'fixed' : 'percent',
    commissionRateBp: Number(r.commission_rate_bp) || 0,
    commissionFixedCents: Number(r.commission_fixed_cents) || 0,
    estimatedCommissionCents: commissionCents,
    rewardPoints: Math.max(0, Number(r.reward_points) || 0),
    buyerPoints: Math.max(0, Number(r.buyer_points) || 0),
    salesCount: Math.max(0, Number(r.sales_count) || 0),
    sortOrder: Number(r.sort_order) || 100,
    status: r.status === 'archived' ? 'archived' : 'active',
    updatedAt: r.updated_at,
  };
}

function makeOrderNo(): string {
  const now = new Date(Date.now() + 8 * 60 * 60 * 1000);
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = randomHex(3).toUpperCase();
  return `JY${ymd}${rand}`;
}

export const onRequestGet = async (context: {
  request: Request;
  env: CloudDbEnv;
}): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  const db = context.env.DB;
  const url = new URL(context.request.url);

  try {
    // --- Teacher Standalone Admin Dashboard ---
    if (url.searchParams.get('admin') === '1') {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }

      const [coursesRes, ordersRes, payoutsRes, topRefRes] = await Promise.all([
        db
          .prepare('SELECT * FROM courses ORDER BY status ASC, sort_order ASC, updated_at DESC')
          .all<CourseRow>(),
        db
          .prepare('SELECT * FROM course_orders ORDER BY created_at DESC LIMIT 120')
          .all<CourseOrderRow>(),
        db
          .prepare(
            `SELECT * FROM payout_requests
             ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
             LIMIT 80`
          )
          .all<PayoutRequestRow>(),
        db
          .prepare(
            `SELECT user_id, display_name, email, wechat_id, invite_code, invited_count,
                    commission_balance_cents, total_commission_cents, withdrawn_commission_cents,
                    points_balance, total_points_earned
             FROM unified_users
             WHERE invited_count > 0 OR total_commission_cents > 0 OR total_points_earned > 0
             ORDER BY total_commission_cents DESC, invited_count DESC
             LIMIT 50`
          )
          .all<Record<string, unknown>>(),
      ]);

      const courses = (coursesRes.results || []).map(serializeCourse);
      const orders = ordersRes.results || [];
      const payouts = payoutsRes.results || [];

      const paidOrders = orders.filter((o) => o.status === 'paid');
      const pendingOrders = orders.filter((o) => o.status === 'submitted_proof' || o.status === 'pending_pay');
      const grossRevenueCents = paidOrders.reduce((s, o) => s + (Number(o.amount_cents) || 0), 0);
      const platformFeeCents = paidOrders.reduce((s, o) => s + (Number(o.platform_fee_cents) || 0), 0);
      const totalCommissionCents = paidOrders.reduce((s, o) => s + (Number(o.commission_cents) || 0), 0);
      const totalPointsIssued = paidOrders.reduce((s, o) => s + (Number(o.reward_points) || 0), 0);
      const pendingPayouts = payouts.filter((p) => p.status === 'pending');

      return jsonResponse(
        {
          ok: true,
          summary: {
            grossRevenueCents,
            platformFeeCents,
            netRevenueCents: Math.max(0, grossRevenueCents - platformFeeCents),
            paidOrdersCount: paidOrders.length,
            pendingOrdersCount: pendingOrders.length,
            submittedProofCount: orders.filter((o) => o.status === 'submitted_proof').length,
            totalCommissionCents,
            totalPointsIssued,
            pendingPayoutsCount: pendingPayouts.length,
            pendingPayoutCashCents: pendingPayouts
              .filter((p) => p.kind === 'cash')
              .reduce((s, p) => s + (Number(p.amount_cents) || 0), 0),
          },
          courses,
          orders,
          payouts,
          referrers: topRefRes.results || [],
        },
        200,
        context.request
      );
    }

    // --- Student / Public Catalog Views ---
    const action = (url.searchParams.get('action') || 'catalog').trim();
    const session = await getSessionUser(db, context.request);

    if (action === 'catalog') {
      const [coursesRes, entRes, ordersRes, storeRow] = await Promise.all([
        db
          .prepare("SELECT * FROM courses WHERE status = 'active' ORDER BY sort_order ASC, updated_at DESC")
          .all<CourseRow>(),
        session
          ? db
              .prepare('SELECT course_id, order_no, granted_at FROM user_course_entitlements WHERE user_id = ?')
              .bind(session.user.user_id)
              .all<{ course_id: string; order_no: string; granted_at: string }>()
          : Promise.resolve({ results: [] as Array<{ course_id: string; order_no: string; granted_at: string }> }),
        session
          ? db
              .prepare(
                `SELECT order_no, course_id, course_title, amount_cents, platform_fee_cents, payment_channel,
                        status, referrer_invite_code, commission_cents, reward_points, buyer_note, teacher_note,
                        paid_at, created_at, updated_at
                 FROM course_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`
              )
              .bind(session.user.user_id)
              .all<Partial<CourseOrderRow>>()
          : Promise.resolve({ results: [] as Array<Partial<CourseOrderRow>> }),
        db
          .prepare(
            `SELECT store_name, wechat_id, phone, qr_image_data_url,
                    pay_qr_wechat_data_url, pay_qr_alipay_data_url, pay_notice_zh
             FROM store_settings WHERE id = 'default'`
          )
          .first<{
            store_name?: string;
            wechat_id?: string;
            phone?: string;
            qr_image_data_url?: string;
            pay_qr_wechat_data_url?: string;
            pay_qr_alipay_data_url?: string;
            pay_notice_zh?: string;
          }>(),
      ]);

      return jsonResponse(
        {
          ok: true,
          courses: (coursesRes.results || []).map(serializeCourse),
          entitlements: entRes.results || [],
          myOrders: ordersRes.results || [],
          paymentConfig: {
            mode: 'manual_qr',
            platformFeeRate: 0,
            storeName: storeRow?.store_name || '佳茵乐器',
            wechatId: storeRow?.wechat_id || 'Flining1990',
            phone: storeRow?.phone || '15227661566',
            contactQrUrl: storeRow?.qr_image_data_url || '/wechat-qr.webp',
            payQrWechatUrl: session ? storeRow?.pay_qr_wechat_data_url || '' : '',
            payQrAlipayUrl: session ? storeRow?.pay_qr_alipay_data_url || '' : '',
            payNoticeZh:
              storeRow?.pay_notice_zh ||
              '0 平台扣率直付给冯老师（微信/支付宝扫码或到店付款），提交付款后老师核对即开课。',
          },
          userReferral: session
            ? {
                inviteCode: session.user.invite_code,
                referredByCode: session.user.referred_by_code || '',
                hasReferrer: Boolean(session.user.referred_by_user_id),
              }
            : null,
        },
        200,
        context.request
      );
    }

    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号' }, 401, context.request);
    }

    if (action === 'my_wallet') {
      const [directRefsRes, refOrdersRes, ledgerRes, payoutsRes] = await Promise.all([
        db
          .prepare(
            `SELECT user_id, display_name, created_at
             FROM unified_users
             WHERE referred_by_user_id = ?
             ORDER BY created_at DESC LIMIT 60`
          )
          .bind(session.user.user_id)
          .all<{ user_id: string; display_name: string; created_at: string }>(),
        db
          .prepare(
            `SELECT order_no, buyer_name, course_title, amount_cents, status, commission_cents, reward_points, paid_at, created_at
             FROM course_orders
             WHERE referrer_user_id = ?
             ORDER BY created_at DESC LIMIT 50`
          )
          .bind(session.user.user_id)
          .all<Partial<CourseOrderRow>>(),
        db
          .prepare('SELECT * FROM reward_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
          .bind(session.user.user_id)
          .all<RewardLedgerRow>(),
        db
          .prepare('SELECT * FROM payout_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
          .bind(session.user.user_id)
          .all<PayoutRequestRow>(),
      ]);

      return jsonResponse(
        {
          ok: true,
          wallet: {
            inviteCode: session.user.invite_code,
            referralUrl: `https://app.031988.xyz/?ref=${encodeURIComponent(session.user.invite_code)}`,
            invitedCount: Math.max(0, Number(session.user.invited_count) || 0),
            pointsBalance: Math.max(0, Number(session.user.points_balance) || 0),
            totalPointsEarned: Math.max(0, Number(session.user.total_points_earned) || 0),
            commissionBalanceCents: Math.max(0, Number(session.user.commission_balance_cents) || 0),
            totalCommissionCents: Math.max(0, Number(session.user.total_commission_cents) || 0),
            withdrawnCommissionCents: Math.max(0, Number(session.user.withdrawn_commission_cents) || 0),
            payoutAccount: session.user.payout_account || session.user.wechat_id || '',
          },
          directReferrals: directRefsRes.results || [],
          referredOrders: refOrdersRes.results || [],
          ledger: ledgerRes.results || [],
          payouts: payoutsRes.results || [],
        },
        200,
        context.request
      );
    }

    return jsonResponse({ ok: false, error: '未知查询 action' }, 400, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'commerce_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '加载课程与分销数据失败' }, 500, context.request);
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
  const nowIso = new Date().toISOString();

  try {
    const body = (await context.request.json()) as Record<string, unknown>;
    const action = String(body.action || '').trim();

    // =========================================================================
    // TEACHER ADMIN ACTIONS (Standalone Console)
    // =========================================================================
    if (action.startsWith('admin_')) {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }

      if (action === 'admin_upsert_course') {
        const title = String(body.title || '').trim().slice(0, 80);
        if (!title) return jsonResponse({ ok: false, error: '请填写课程名称' }, 400, context.request);
        const id = String(body.id || '').trim().slice(0, 48) || `course_${randomHex(4)}`;
        const subtitle = String(body.subtitle || '').trim().slice(0, 120);
        const category = ['course', 'vip', 'bundle'].includes(String(body.category))
          ? String(body.category)
          : 'course';
        const coverBadge = String(body.coverBadge || '').trim().slice(0, 20);
        const description = String(body.description || '').trim().slice(0, 400);
        const priceCents = Math.max(0, Math.min(50_000_000, Math.round(Number(body.priceCents) || 0)));
        const originalPriceCents = Math.max(0, Math.min(50_000_000, Math.round(Number(body.originalPriceCents) || 0)));
        const grantsPro = body.grantsPro ? 1 : 0;
        const grantsFriend = body.grantsFriend !== false ? 1 : 0;
        const commissionType = body.commissionType === 'fixed' ? 'fixed' : 'percent';
        const commissionRateBp = Math.max(0, Math.min(5000, Math.round(Number(body.commissionRateBp) || 0)));
        const commissionFixedCents = Math.max(0, Math.min(priceCents, Math.round(Number(body.commissionFixedCents) || 0)));
        const rewardPoints = Math.max(0, Math.min(100_000, Math.round(Number(body.rewardPoints) || 0)));
        const buyerPoints = Math.max(0, Math.min(100_000, Math.round(Number(body.buyerPoints) || 0)));
        const sortOrder = Math.max(1, Math.min(999, Math.round(Number(body.sortOrder) || 50)));
        const status = body.status === 'archived' ? 'archived' : 'active';

        await db
          .prepare(
            `INSERT INTO courses (
              id, title, subtitle, category, cover_badge, description,
              price_cents, original_price_cents, grants_pro, grants_friend,
              commission_type, commission_rate_bp, commission_fixed_cents,
              reward_points, buyer_points, sort_order, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title = excluded.title,
              subtitle = excluded.subtitle,
              category = excluded.category,
              cover_badge = excluded.cover_badge,
              description = excluded.description,
              price_cents = excluded.price_cents,
              original_price_cents = excluded.original_price_cents,
              grants_pro = excluded.grants_pro,
              grants_friend = excluded.grants_friend,
              commission_type = excluded.commission_type,
              commission_rate_bp = excluded.commission_rate_bp,
              commission_fixed_cents = excluded.commission_fixed_cents,
              reward_points = excluded.reward_points,
              buyer_points = excluded.buyer_points,
              sort_order = excluded.sort_order,
              status = excluded.status,
              updated_at = excluded.updated_at`
          )
          .bind(
            id,
            title,
            subtitle,
            category,
            coverBadge,
            description,
            priceCents,
            originalPriceCents,
            grantsPro,
            grantsFriend,
            commissionType,
            commissionRateBp,
            commissionFixedCents,
            rewardPoints,
            buyerPoints,
            sortOrder,
            status,
            nowIso,
            nowIso
          )
          .run();

        const fresh = await db.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<CourseRow>();
        return jsonResponse({ ok: true, course: fresh ? serializeCourse(fresh) : null }, 200, context.request);
      }

      if (action === 'admin_toggle_course_status') {
        const id = String(body.id || '').trim();
        const status = body.status === 'archived' ? 'archived' : 'active';
        if (!id) return jsonResponse({ ok: false, error: '缺少课程 ID' }, 400, context.request);
        await db
          .prepare('UPDATE courses SET status = ?, updated_at = ? WHERE id = ?')
          .bind(status, nowIso, id)
          .run();
        return jsonResponse({ ok: true, id, status }, 200, context.request);
      }

      if (action === 'admin_confirm_order') {
        const orderNo = String(body.orderNo || '').trim();
        const teacherNote = String(body.teacherNote || '').trim().slice(0, 200);
        if (!orderNo) return jsonResponse({ ok: false, error: '缺少订单号' }, 400, context.request);

        const order = await db
          .prepare('SELECT * FROM course_orders WHERE order_no = ?')
          .bind(orderNo)
          .first<CourseOrderRow>();
        if (!order) return jsonResponse({ ok: false, error: '订单不存在' }, 404, context.request);
        if (order.status === 'paid') {
          return jsonResponse({ ok: true, alreadyPaid: true, order }, 200, context.request);
        }
        if (order.status !== 'pending_pay' && order.status !== 'submitted_proof') {
          return jsonResponse({ ok: false, error: `当前订单状态（${order.status}）不可确认收款` }, 400, context.request);
        }

        const course = await db
          .prepare('SELECT * FROM courses WHERE id = ?')
          .bind(order.course_id)
          .first<CourseRow>();

        // Atomic status transition guard to prevent double settlement
        const upd = await db
          .prepare(
            `UPDATE course_orders
             SET status = 'paid',
                 paid_at = ?,
                 confirmed_by = 'teacher',
                 teacher_note = CASE WHEN ? != '' THEN ? ELSE teacher_note END,
                 commission_settled = CASE WHEN referrer_user_id != '' AND referrer_user_id != user_id THEN 1 ELSE 0 END,
                 updated_at = ?
             WHERE order_no = ? AND status IN ('pending_pay', 'submitted_proof')`
          )
          .bind(nowIso, teacherNote, teacherNote, nowIso, orderNo)
          .run();

        if (!upd.meta?.changes) {
          return jsonResponse({ ok: false, error: '订单已被处理，请刷新查看最新状态' }, 409, context.request);
        }

        // 1. Grant buyer course entitlement + Pro/Friend flags + buyer points
        await db
          .prepare(
            `INSERT OR IGNORE INTO user_course_entitlements (id, user_id, course_id, order_no, granted_at)
             VALUES (?, ?, ?, ?, ?)`
          )
          .bind(`ent_${randomHex(6)}`, order.user_id, order.course_id, orderNo, nowIso)
          .run();

        const grantsPro = course ? Number(course.grants_pro) === 1 : false;
        const grantsFriend = course ? Number(course.grants_friend) === 1 : true;
        const buyerPts = course ? Math.max(0, Number(course.buyer_points) || 0) : 0;

        await db
          .prepare(
            `UPDATE unified_users
             SET is_pro = CASE WHEN ? = 1 THEN 1 ELSE is_pro END,
                 is_friend = CASE WHEN ? = 1 THEN 1 ELSE is_friend END,
                 friend_status = CASE WHEN ? = 1 THEN 'approved' ELSE friend_status END,
                 unlocked_all_pk = CASE WHEN ? = 1 THEN 1 ELSE unlocked_all_pk END,
                 points_balance = COALESCE(points_balance, 0) + ?,
                 total_points_earned = COALESCE(total_points_earned, 0) + ?,
                 updated_at = ?
             WHERE user_id = ?`
          )
          .bind(
            grantsPro ? 1 : 0,
            grantsFriend ? 1 : 0,
            grantsFriend ? 1 : 0,
            grantsFriend ? 1 : 0,
            buyerPts,
            buyerPts,
            nowIso,
            order.user_id
          )
          .run();

        if (buyerPts > 0) {
          await db
            .prepare(
              `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, order_no, note, created_at)
               VALUES (?, ?, 'points_earn', 0, ?, ?, ?, ?)`
            )
            .bind(`led_${randomHex(6)}`, order.user_id, buyerPts, orderNo, `购课赠分：${order.course_title}`, nowIso)
            .run();
        }

        if (course) {
          await db
            .prepare('UPDATE courses SET sales_count = COALESCE(sales_count, 0) + 1, updated_at = ? WHERE id = ?')
            .bind(nowIso, course.id)
            .run();
        }

        // 2. Strictly 1-level direct referrer commission & points settlement
        const refUserId = (order.referrer_user_id || '').trim();
        const commCents = Math.max(0, Number(order.commission_cents) || 0);
        const refPts = Math.max(0, Number(order.reward_points) || 0);

        if (refUserId && refUserId !== order.user_id && (commCents > 0 || refPts > 0)) {
          await db
            .prepare(
              `UPDATE unified_users
               SET commission_balance_cents = COALESCE(commission_balance_cents, 0) + ?,
                   total_commission_cents = COALESCE(total_commission_cents, 0) + ?,
                   points_balance = COALESCE(points_balance, 0) + ?,
                   total_points_earned = COALESCE(total_points_earned, 0) + ?,
                   updated_at = ?
               WHERE user_id = ?`
            )
            .bind(commCents, commCents, refPts, refPts, nowIso, refUserId)
            .run();

          await db
            .prepare(
              `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, order_no, note, created_at)
               VALUES (?, ?, 'commission_earn', ?, ?, ?, ?, ?)`
            )
            .bind(
              `led_${randomHex(6)}`,
              refUserId,
              commCents,
              refPts,
              orderNo,
              `好友「${order.buyer_name || '学员'}」购买《${order.course_title}》一级直推奖励`,
              nowIso
            )
            .run();
        }

        return jsonResponse(
          {
            ok: true,
            orderNo,
            settledReferrer: refUserId && refUserId !== order.user_id ? refUserId : null,
            commissionCents: commCents,
            rewardPoints: refPts,
          },
          200,
          context.request
        );
      }

      if (action === 'admin_cancel_or_refund_order') {
        const orderNo = String(body.orderNo || '').trim();
        const teacherNote = String(body.teacherNote || '').trim().slice(0, 200);
        if (!orderNo) return jsonResponse({ ok: false, error: '缺少订单号' }, 400, context.request);

        const order = await db
          .prepare('SELECT * FROM course_orders WHERE order_no = ?')
          .bind(orderNo)
          .first<CourseOrderRow>();
        if (!order) return jsonResponse({ ok: false, error: '订单不存在' }, 404, context.request);

        const nextStatus = order.status === 'paid' ? 'refunded' : 'cancelled';
        const upd = await db
          .prepare(
            `UPDATE course_orders
             SET status = ?,
                 teacher_note = CASE WHEN ? != '' THEN ? ELSE teacher_note END,
                 commission_settled = CASE WHEN commission_settled = 1 THEN -1 ELSE commission_settled END,
                 updated_at = ?
             WHERE order_no = ? AND status IN ('pending_pay', 'submitted_proof', 'paid')`
          )
          .bind(nextStatus, teacherNote, teacherNote, nowIso, orderNo)
          .run();

        if (!upd.meta?.changes) {
          return jsonResponse({ ok: false, error: '订单状态不可更改' }, 409, context.request);
        }

        // Claw back referrer commission/points if order had already been settled
        if (order.status === 'paid' && Number(order.commission_settled) === 1 && order.referrer_user_id) {
          const commCents = Math.max(0, Number(order.commission_cents) || 0);
          const refPts = Math.max(0, Number(order.reward_points) || 0);
          await db
            .prepare(
              `UPDATE unified_users
               SET commission_balance_cents = MAX(0, COALESCE(commission_balance_cents, 0) - ?),
                   points_balance = MAX(0, COALESCE(points_balance, 0) - ?),
                   updated_at = ?
               WHERE user_id = ?`
            )
            .bind(commCents, refPts, nowIso, order.referrer_user_id)
            .run();

          await db
            .prepare(
              `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, order_no, note, created_at)
               VALUES (?, ?, 'commission_clawback', ?, ?, ?, ?, ?)`
            )
            .bind(
              `led_${randomHex(6)}`,
              order.referrer_user_id,
              -commCents,
              -refPts,
              orderNo,
              `订单 ${orderNo} 退款冲回奖励`,
              nowIso
            )
            .run();
        }

        return jsonResponse({ ok: true, orderNo, status: nextStatus }, 200, context.request);
      }

      if (action === 'admin_process_payout') {
        const payoutId = String(body.payoutId || '').trim();
        const decision = body.decision === 'paid' ? 'paid' : 'rejected';
        const teacherNote = String(body.teacherNote || '').trim().slice(0, 200);
        if (!payoutId) return jsonResponse({ ok: false, error: '缺少提现单号' }, 400, context.request);

        const reqRow = await db
          .prepare('SELECT * FROM payout_requests WHERE id = ?')
          .bind(payoutId)
          .first<PayoutRequestRow>();
        if (!reqRow) return jsonResponse({ ok: false, error: '申请不存在' }, 404, context.request);
        if (reqRow.status !== 'pending') {
          return jsonResponse({ ok: false, error: '该申请已处理' }, 409, context.request);
        }

        const upd = await db
          .prepare(
            `UPDATE payout_requests
             SET status = ?, teacher_note = ?, processed_at = ?, updated_at = ?
             WHERE id = ? AND status = 'pending'`
          )
          .bind(decision, teacherNote, nowIso, nowIso, payoutId)
          .run();
        if (!upd.meta?.changes) {
          return jsonResponse({ ok: false, error: '该申请已被处理' }, 409, context.request);
        }

        if (decision === 'paid' && reqRow.kind === 'cash') {
          await db
            .prepare(
              `UPDATE unified_users
               SET withdrawn_commission_cents = COALESCE(withdrawn_commission_cents, 0) + ?,
                   updated_at = ?
               WHERE user_id = ?`
            )
            .bind(reqRow.amount_cents, nowIso, reqRow.user_id)
            .run();
        } else if (decision === 'rejected') {
          // Refund frozen cash/points back to referrer wallet
          if (reqRow.kind === 'cash') {
            await db
              .prepare(
                `UPDATE unified_users
                 SET commission_balance_cents = COALESCE(commission_balance_cents, 0) + ?,
                     updated_at = ?
                 WHERE user_id = ?`
              )
              .bind(reqRow.amount_cents, nowIso, reqRow.user_id)
              .run();
            await db
              .prepare(
                `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, payout_id, note, created_at)
                 VALUES (?, ?, 'payout_refund', ?, 0, ?, ?, ?)`
              )
              .bind(
                `led_${randomHex(6)}`,
                reqRow.user_id,
                reqRow.amount_cents,
                payoutId,
                `提现驳回退回余额${teacherNote ? `：${teacherNote}` : ''}`,
                nowIso
              )
              .run();
          } else {
            await db
              .prepare(
                `UPDATE unified_users
                 SET points_balance = COALESCE(points_balance, 0) + ?,
                     updated_at = ?
                 WHERE user_id = ?`
              )
              .bind(reqRow.points_amount, nowIso, reqRow.user_id)
              .run();
            await db
              .prepare(
                `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, payout_id, note, created_at)
                 VALUES (?, ?, 'payout_refund', 0, ?, ?, ?, ?)`
              )
              .bind(
                `led_${randomHex(6)}`,
                reqRow.user_id,
                reqRow.points_amount,
                payoutId,
                `积分兑换驳回退回${teacherNote ? `：${teacherNote}` : ''}`,
                nowIso
              )
              .run();
          }
        }

        return jsonResponse({ ok: true, payoutId, status: decision }, 200, context.request);
      }

      return jsonResponse({ ok: false, error: '未知管理操作' }, 400, context.request);
    }

    // =========================================================================
    // STUDENT ACTIONS (Require verified session)
    // =========================================================================
    const session = await getSessionUser(db, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号' }, 401, context.request);
    }

    if (action === 'create_order') {
      const courseId = String(body.courseId || '').trim();
      const paymentChannel = body.paymentChannel === 'offline_store' ? 'offline_store' : 'manual_qr';
      const buyerContact = String(body.buyerContact || session.user.wechat_id || session.user.phone || session.user.email || '')
        .trim()
        .slice(0, 80);
      const buyerNote = String(body.buyerNote || '').trim().slice(0, 200);
      const optionalRefCode = String(body.refCode || '').trim().toUpperCase().slice(0, 16);

      const course = await db
        .prepare("SELECT * FROM courses WHERE id = ? AND status = 'active'")
        .bind(courseId)
        .first<CourseRow>();
      if (!course) {
        return jsonResponse({ ok: false, error: '该课程不存在或已下架' }, 404, context.request);
      }

      // Determine strictly 1-level direct referrer (locked at signup first; else optional refCode, never self!)
      let referrerUserId = (session.user.referred_by_user_id || '').trim();
      let referrerInviteCode = (session.user.referred_by_code || '').trim();

      if (!referrerUserId && referrerInviteCode) {
        const refRow = await db
          .prepare('SELECT user_id, invite_code FROM unified_users WHERE invite_code = ?')
          .bind(referrerInviteCode)
          .first<{ user_id: string; invite_code: string }>();
        if (refRow && refRow.user_id !== session.user.user_id) {
          referrerUserId = refRow.user_id;
          referrerInviteCode = refRow.invite_code;
        }
      }

      if (!referrerUserId && optionalRefCode) {
        const refRow = await db
          .prepare('SELECT user_id, invite_code FROM unified_users WHERE invite_code = ?')
          .bind(optionalRefCode)
          .first<{ user_id: string; invite_code: string }>();
        if (refRow && refRow.user_id !== session.user.user_id) {
          referrerUserId = refRow.user_id;
          referrerInviteCode = refRow.invite_code;
          // Lock 1-level referrer permanently on first valid code
          await db
            .prepare(
              `UPDATE unified_users
               SET referred_by_user_id = ?, referred_by_code = ?, updated_at = ?
               WHERE user_id = ? AND COALESCE(referred_by_user_id, '') = ''`
            )
            .bind(referrerUserId, referrerInviteCode, nowIso, session.user.user_id)
            .run();
        }
      }

      if (referrerUserId === session.user.user_id) {
        referrerUserId = '';
        referrerInviteCode = '';
      }

      const orderNo = makeOrderNo();
      const commissionCents = referrerUserId ? calcCommissionCents(course) : 0;
      const rewardPoints = referrerUserId ? Math.max(0, Number(course.reward_points) || 0) : 0;

      await db
        .prepare(
          `INSERT INTO course_orders (
            order_no, user_id, buyer_name, buyer_contact, course_id, course_title,
            amount_cents, platform_fee_cents, payment_channel, payment_proof_url, buyer_note,
            external_trade_no, status, referrer_user_id, referrer_invite_code,
            commission_cents, reward_points, commission_settled, teacher_note,
            paid_at, confirmed_by, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, '', ?, '', 'pending_pay', ?, ?, ?, ?, 0, '', '', '', ?, ?)`
        )
        .bind(
          orderNo,
          session.user.user_id,
          session.user.display_name,
          buyerContact,
          course.id,
          course.title,
          course.price_cents,
          paymentChannel,
          buyerNote,
          referrerUserId,
          referrerInviteCode,
          commissionCents,
          rewardPoints,
          nowIso,
          nowIso
        )
        .run();

      return jsonResponse(
        {
          ok: true,
          order: {
            order_no: orderNo,
            course_id: course.id,
            course_title: course.title,
            amount_cents: course.price_cents,
            platform_fee_cents: 0,
            payment_channel: paymentChannel,
            status: 'pending_pay',
            referrer_invite_code: referrerInviteCode,
            commission_cents: commissionCents,
            reward_points: rewardPoints,
            created_at: nowIso,
          },
        },
        200,
        context.request
      );
    }

    if (action === 'submit_proof') {
      const orderNo = String(body.orderNo || '').trim();
      const buyerContact = String(body.buyerContact || '').trim().slice(0, 80);
      const buyerNote = String(body.buyerNote || '').trim().slice(0, 200);
      const proofUrl = String(body.paymentProofUrl || '').trim();
      if (proofUrl.length > 480_000) {
        return jsonResponse({ ok: false, error: '付款截图过大，请重新选择或压缩后提交' }, 413, context.request);
      }

      const upd = await db
        .prepare(
          `UPDATE course_orders
           SET status = 'submitted_proof',
               buyer_contact = CASE WHEN ? != '' THEN ? ELSE buyer_contact END,
               buyer_note = CASE WHEN ? != '' THEN ? ELSE buyer_note END,
               payment_proof_url = CASE WHEN ? != '' THEN ? ELSE payment_proof_url END,
               updated_at = ?
           WHERE order_no = ? AND user_id = ? AND status IN ('pending_pay', 'submitted_proof')`
        )
        .bind(buyerContact, buyerContact, buyerNote, buyerNote, proofUrl, proofUrl, nowIso, orderNo, session.user.user_id)
        .run();

      if (!upd.meta?.changes) {
        return jsonResponse({ ok: false, error: '未找到可提交凭证的待付款订单' }, 404, context.request);
      }
      return jsonResponse({ ok: true, orderNo, status: 'submitted_proof' }, 200, context.request);
    }

    if (action === 'cancel_order') {
      const orderNo = String(body.orderNo || '').trim();
      const upd = await db
        .prepare(
          `UPDATE course_orders
           SET status = 'cancelled', updated_at = ?
           WHERE order_no = ? AND user_id = ? AND status IN ('pending_pay', 'submitted_proof')`
        )
        .bind(nowIso, orderNo, session.user.user_id)
        .run();
      if (!upd.meta?.changes) {
        return jsonResponse({ ok: false, error: '该订单不可取消' }, 400, context.request);
      }
      return jsonResponse({ ok: true, orderNo, status: 'cancelled' }, 200, context.request);
    }

    if (action === 'request_payout') {
      const kind = body.kind === 'points' ? 'points' : 'cash';
      const payoutMethod = ['wechat', 'alipay', 'store'].includes(String(body.payoutMethod))
        ? String(body.payoutMethod)
        : 'wechat';
      const payoutAccount = String(body.payoutAccount || '').trim().slice(0, 80);
      if (!payoutAccount) {
        return jsonResponse({ ok: false, error: '请填写收款微信号/手机号或核销备注' }, 400, context.request);
      }

      const payoutId = `pay_${randomHex(6)}`;

      if (kind === 'cash') {
        const amountCents = Math.round(Number(body.amountCents) || 0);
        if (amountCents < 1000) {
          return jsonResponse({ ok: false, error: '现金抽成满 ¥10 起即可申请微信提现（0 手续费）' }, 400, context.request);
        }
        // Atomic balance check & freeze
        const dec = await db
          .prepare(
            `UPDATE unified_users
             SET commission_balance_cents = commission_balance_cents - ?,
                 payout_account = ?,
                 updated_at = ?
             WHERE user_id = ? AND COALESCE(commission_balance_cents, 0) >= ?`
          )
          .bind(amountCents, payoutAccount, nowIso, session.user.user_id, amountCents)
          .run();
        if (!dec.meta?.changes) {
          return jsonResponse({ ok: false, error: '可提现抽成余额不足' }, 400, context.request);
        }

        await db
          .prepare(
            `INSERT INTO payout_requests (
              id, user_id, user_name, kind, amount_cents, points_amount, payout_method,
              payout_account, status, teacher_note, processed_at, created_at, updated_at
            ) VALUES (?, ?, ?, 'cash', ?, 0, ?, ?, 'pending', '', '', ?, ?)`
          )
          .bind(payoutId, session.user.user_id, session.user.display_name, amountCents, payoutMethod, payoutAccount, nowIso, nowIso)
          .run();

        await db
          .prepare(
            `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, payout_id, note, created_at)
             VALUES (?, ?, 'payout_freeze', ?, 0, ?, ?, ?)`
          )
          .bind(`led_${randomHex(6)}`, session.user.user_id, -amountCents, payoutId, `申请提现 ¥${(amountCents / 100).toFixed(2)}（${payoutAccount}）`, nowIso)
          .run();

        return jsonResponse({ ok: true, payoutId, kind: 'cash', amountCents }, 200, context.request);
      } else {
        const pointsAmount = Math.round(Number(body.pointsAmount) || 0);
        if (pointsAmount < 50) {
          return jsonResponse({ ok: false, error: '积分满 50 分即可申请抵扣学费或兑换琴行配件' }, 400, context.request);
        }
        const dec = await db
          .prepare(
            `UPDATE unified_users
             SET points_balance = points_balance - ?,
                 payout_account = ?,
                 updated_at = ?
             WHERE user_id = ? AND COALESCE(points_balance, 0) >= ?`
          )
          .bind(pointsAmount, payoutAccount, nowIso, session.user.user_id, pointsAmount)
          .run();
        if (!dec.meta?.changes) {
          return jsonResponse({ ok: false, error: '可用积分余额不足' }, 400, context.request);
        }

        await db
          .prepare(
            `INSERT INTO payout_requests (
              id, user_id, user_name, kind, amount_cents, points_amount, payout_method,
              payout_account, status, teacher_note, processed_at, created_at, updated_at
            ) VALUES (?, ?, ?, 'points', 0, ?, ?, ?, 'pending', '', '', ?, ?)`
          )
          .bind(payoutId, session.user.user_id, session.user.display_name, pointsAmount, payoutMethod, payoutAccount, nowIso, nowIso)
          .run();

        await db
          .prepare(
            `INSERT INTO reward_ledger (id, user_id, entry_type, amount_cents, points_delta, payout_id, note, created_at)
             VALUES (?, ?, 'points_redeem', 0, ?, ?, ?, ?)`
          )
          .bind(`led_${randomHex(6)}`, session.user.user_id, -pointsAmount, payoutId, `申请兑换 ${pointsAmount} 积分（${payoutAccount}）`, nowIso)
          .run();

        return jsonResponse({ ok: true, payoutId, kind: 'points', pointsAmount }, 200, context.request);
      }
    }

    return jsonResponse({ ok: false, error: '未知操作' }, 400, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'commerce_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '提交失败，请稍后重试' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
