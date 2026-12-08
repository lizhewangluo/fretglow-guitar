import type { CloudDbEnv, D1DatabaseLike } from './d1Types';

export interface UnifiedUserRow {
  user_id: string;
  display_name: string;
  email?: string;
  email_verified?: number;
  password_hash?: string;
  phone: string;
  wechat_id: string;
  wechat_openid: string;
  wechat_unionid: string;
  avatar_url: string;
  provider: string;
  student_class_code: string;
  is_pro: number;
  is_friend: number;
  friend_status: string;
  friend_applied_wechat: string;
  friend_applied_at: string;
  invite_code: string;
  referred_by_code: string;
  referred_by_user_id?: string;
  invited_count: number;
  points_balance?: number;
  total_points_earned?: number;
  commission_balance_cents?: number;
  total_commission_cents?: number;
  withdrawn_commission_cents?: number;
  payout_account?: string;
  ambassador_level: number;
  free_unlimited_until: string;
  revive_day: string;
  revives_today: number;
  share_unlocked_day: string;
  total_revives: number;
  total_shares: number;
  newbie_revive_left: number;
  unlocked_all_pk: number;
  created_at: string;
  last_login_at: string;
  updated_at: string;
}

export interface GrowthPolicy {
  friendPasscodes: string[];
  dailyFreeRevives: number;
  shareUnlocksDailyUnlimited: boolean;
  referralBonusDays: number;
  ambassadorThreshold: number;
  updatedAt: string;
}

export interface ReviveStatus {
  tier:
    | 'ambassador'
    | 'referral_vip'
    | 'share_unlocked'
    | 'friend_free'
    | 'newbie_ticket'
    | 'friend_need_share'
    | 'need_friend';
  gate: 'instant' | 'add_friend' | 'share_poster';
  canInstantRevive: boolean;
  isUnlimitedToday: boolean;
  isAmbassador: boolean;
  hasReferralBonus: boolean;
  shareUnlockedToday: boolean;
  freeLeftToday: number;
  dailyFreeLimit: number;
  revivesToday: number;
  newbieReviveLeft: number;
  freeUnlimitedUntil: string;
  invitedCount: number;
  ambassadorThreshold: number;
  totalRevives: number;
  totalShares: number;
  badgeText: string;
  nextHint: string;
}

export interface PublicUnifiedUser {
  userId: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneMasked: string;
  wechatId: string;
  avatarUrl: string;
  provider: 'email' | 'phone' | 'wechat' | 'wechat_oauth' | 'student';
  studentClassCode: string;
  isPro: boolean;
  isFriend: boolean;
  friendStatus: 'none' | 'pending' | 'approved';
  friendAppliedWechat: string;
  inviteCode: string;
  referredByCode: string;
  referredByUserId: string;
  invitedCount: number;
  pointsBalance: number;
  totalPointsEarned: number;
  commissionBalanceCents: number;
  totalCommissionCents: number;
  withdrawnCommissionCents: number;
  payoutAccount: string;
  ambassadorLevel: number;
  freeUnlimitedUntil: string;
  unlockedAllPk: boolean;
  reviveStatus: ReviveStatus;
  createdAt: string;
  lastLoginAt: string;
}

export const DEFAULT_POLICY: GrowthPolicy = {
  friendPasscodes: ['JY2026', '0319', 'VIP888', 'FLINING', 'DY2026', 'LS2026', 'VIP666', 'JIAYIN'],
  dailyFreeRevives: 2,
  shareUnlocksDailyUnlimited: true,
  referralBonusDays: 3,
  ambassadorThreshold: 3,
  updatedAt: '',
};

const SSO_COOKIE_NAME = 'fg_sso';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function beijingDateStr(now = new Date()): string {
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utc8.toISOString().slice(0, 10);
}

export function randomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  let out = 'JY';
  for (let i = 0; i < 4; i++) {
    out += alphabet[arr[i] % alphabet.length];
  }
  return out;
}

export function maskPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 11) {
    return `${clean.slice(0, 3)}****${clean.slice(7)}`;
  }
  return phone;
}

export function extractSessionToken(request: Request): string {
  const auth = request.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    const t = auth.slice(7).trim();
    if (t) return t;
  }
  try {
    const u = new URL(request.url);
    const qToken = (u.searchParams.get('token') || '').trim();
    if (qToken) return qToken;
  } catch {
    /* ignore */
  }
  const cookieHeader = request.headers.get('Cookie') || '';
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === SSO_COOKIE_NAME && v) {
        try {
          return decodeURIComponent(v);
        } catch {
          return v;
        }
      }
    }
  }
  return '';
}

export function buildSsoSetCookie(
  token: string,
  request: Request,
  env: CloudDbEnv,
  clear = false
): string {
  let host = '';
  try {
    host = new URL(request.url).hostname.toLowerCase();
  } catch {
    host = '';
  }
  const isProdDomain = host === '031988.xyz' || host.endsWith('.031988.xyz');
  const domainPart = isProdDomain
    ? `; Domain=${(env.SSO_COOKIE_DOMAIN || '.031988.xyz').trim()}`
    : '';
  const securePart = request.url.startsWith('https://') ? '; Secure' : '';
  const maxAge = clear ? 0 : Math.floor(SESSION_TTL_MS / 1000);
  const val = clear ? '' : encodeURIComponent(token);
  return `${SSO_COOKIE_NAME}=${val}; Path=/${domainPart}; Max-Age=${maxAge}; SameSite=Lax; HttpOnly${securePart}`;
}

export async function loadGrowthPolicy(db: D1DatabaseLike): Promise<GrowthPolicy> {
  try {
    const row = await db
      .prepare('SELECT * FROM growth_config_kv WHERE id = ?')
      .bind('default')
      .first<{
        friend_passcodes_json?: string;
        daily_free_revives?: number;
        share_unlocks_daily_unlimited?: number;
        referral_bonus_days?: number;
        ambassador_threshold?: number;
        updated_at?: string;
      }>();
    if (!row) return { ...DEFAULT_POLICY };
    let passcodes = DEFAULT_POLICY.friendPasscodes;
    try {
      const parsed = JSON.parse(row.friend_passcodes_json || '[]');
      if (Array.isArray(parsed) && parsed.length > 0) {
        passcodes = parsed.map((x) => String(x).trim().toUpperCase()).filter(Boolean);
      }
    } catch {
      /* keep default */
    }
    return {
      friendPasscodes: passcodes,
      dailyFreeRevives: Math.max(0, Math.min(20, Number(row.daily_free_revives ?? 2))),
      shareUnlocksDailyUnlimited: Number(row.share_unlocks_daily_unlimited ?? 1) === 1,
      referralBonusDays: Math.max(1, Math.min(30, Number(row.referral_bonus_days ?? 3))),
      ambassadorThreshold: Math.max(1, Math.min(20, Number(row.ambassador_threshold ?? 3))),
      updatedAt: row.updated_at || '',
    };
  } catch {
    return { ...DEFAULT_POLICY };
  }
}

export function computeReviveStatus(row: UnifiedUserRow, policy: GrowthPolicy): ReviveStatus {
  const today = beijingDateStr();
  const revivesToday = row.revive_day === today ? Math.max(0, Number(row.revives_today) || 0) : 0;
  const invitedCount = Math.max(0, Number(row.invited_count) || 0);
  const isAmbassador = Number(row.ambassador_level) >= 1 || invitedCount >= policy.ambassadorThreshold;
  const freeUntilMs = row.free_unlimited_until ? Date.parse(row.free_unlimited_until) : 0;
  const hasReferralBonus = Boolean(freeUntilMs && freeUntilMs > Date.now());
  const shareUnlockedToday =
    row.share_unlocked_day === today && policy.shareUnlocksDailyUnlimited;
  const isFriend = Number(row.is_friend) === 1;
  const freeLeftToday = isFriend ? Math.max(0, policy.dailyFreeRevives - revivesToday) : 0;
  const newbieReviveLeft = Math.max(0, Number(row.newbie_revive_left) || 0);

  const isUnlimitedToday = isAmbassador || hasReferralBonus || shareUnlockedToday;
  const canInstantRevive = isUnlimitedToday || freeLeftToday > 0 || newbieReviveLeft > 0;

  let gate: ReviveStatus['gate'] = 'instant';
  let tier: ReviveStatus['tier'] = 'friend_free';
  let badgeText = '👑 佳茵认证好友';
  let nextHint = '';

  if (isAmbassador) {
    tier = 'ambassador';
    gate = 'instant';
    badgeText = '👑 佳茵荣誉推广大使';
    nextHint = '永久免分享无限复活 · 凭徽章到临城佳茵乐器领好礼';
  } else if (hasReferralBonus) {
    tier = 'referral_vip';
    gate = 'instant';
    const daysLeft = Math.max(1, Math.ceil((freeUntilMs - Date.now()) / (24 * 60 * 60 * 1000)));
    badgeText = `🌟 裂变免分享特权（剩 ${daysLeft} 天）`;
    nextHint = `已成功邀 ${invitedCount}/${policy.ambassadorThreshold} 位新好友，满 ${policy.ambassadorThreshold} 人永久无限复活`;
  } else if (shareUnlockedToday) {
    tier = 'share_unlocked';
    gate = 'instant';
    badgeText = '🔥 今日分享已解锁 · 无限复活';
    nextHint = `专属海报有人扫码登录即送 ${policy.referralBonusDays} 天免分享特权`;
  } else if (freeLeftToday > 0) {
    tier = 'friend_free';
    gate = 'instant';
    badgeText = `💚 佳茵好友 · 今日直通复活 ${freeLeftToday}/${policy.dailyFreeRevives}`;
    nextHint = `今日免费直通复活剩 ${freeLeftToday} 次，用完后分享专属海报解锁当日无限复活`;
  } else if (newbieReviveLeft > 0) {
    tier = 'newbie_ticket';
    gate = 'instant';
    badgeText = `🎁 受邀新手礼 · 免费复活体验 ×${newbieReviveLeft}`;
    nextHint = '体验后加冯老师微信（Flining1990）升级永久好友特权';
  } else if (!isFriend) {
    tier = 'need_friend';
    gate = 'add_friend';
    badgeText =
      row.friend_status === 'pending'
        ? '⏳ 好友认证审核中（输口令可秒过）'
        : '🔒 加冯老师微信解锁复活特权';
    nextHint = '添加冯立宁老师微信 Flining1990 认证好友，立刻满血复活并享每日免费复活';
  } else {
    tier = 'friend_need_share';
    gate = 'share_poster';
    badgeText = '📣 分享专属战绩海报 · 解锁今日无限复活';
    nextHint = `今日 ${policy.dailyFreeRevives} 次免费复活已用完，转发专属海报到朋友圈/家长群即可今日无限复活`;
  }

  return {
    tier,
    gate,
    canInstantRevive,
    isUnlimitedToday,
    isAmbassador,
    hasReferralBonus,
    shareUnlockedToday,
    freeLeftToday,
    dailyFreeLimit: policy.dailyFreeRevives,
    revivesToday,
    newbieReviveLeft,
    freeUnlimitedUntil: row.free_unlimited_until || '',
    invitedCount,
    ambassadorThreshold: policy.ambassadorThreshold,
    totalRevives: Math.max(0, Number(row.total_revives) || 0),
    totalShares: Math.max(0, Number(row.total_shares) || 0),
    badgeText,
    nextHint,
  };
}

export function serializePublicUser(row: UnifiedUserRow, policy: GrowthPolicy): PublicUnifiedUser {
  const provider =
    row.provider === 'email' ||
    row.provider === 'wechat' ||
    row.provider === 'wechat_oauth' ||
    row.provider === 'student'
      ? row.provider
      : 'phone';
  const friendStatus =
    row.friend_status === 'approved' || row.friend_status === 'pending' ? row.friend_status : 'none';
  return {
    userId: row.user_id,
    displayName: row.display_name,
    email: row.email || '',
    emailVerified: Number(row.email_verified) === 1,
    phone: row.phone || '',
    phoneMasked: maskPhone(row.phone || ''),
    wechatId: row.wechat_id || '',
    avatarUrl: row.avatar_url || '',
    provider,
    studentClassCode: row.student_class_code || '',
    isPro: Number(row.is_pro) === 1,
    isFriend: Number(row.is_friend) === 1,
    friendStatus,
    friendAppliedWechat: row.friend_applied_wechat || '',
    inviteCode: row.invite_code,
    referredByCode: row.referred_by_code || '',
    referredByUserId: row.referred_by_user_id || '',
    invitedCount: Math.max(0, Number(row.invited_count) || 0),
    pointsBalance: Math.max(0, Number(row.points_balance) || 0),
    totalPointsEarned: Math.max(0, Number(row.total_points_earned) || 0),
    commissionBalanceCents: Math.max(0, Number(row.commission_balance_cents) || 0),
    totalCommissionCents: Math.max(0, Number(row.total_commission_cents) || 0),
    withdrawnCommissionCents: Math.max(0, Number(row.withdrawn_commission_cents) || 0),
    payoutAccount: row.payout_account || '',
    ambassadorLevel: Math.max(0, Number(row.ambassador_level) || 0),
    freeUnlimitedUntil: row.free_unlimited_until || '',
    unlockedAllPk: Number(row.unlocked_all_pk) === 1 || Number(row.is_friend) === 1,
    reviveStatus: computeReviveStatus(row, policy),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

export async function getSessionUser(
  db: D1DatabaseLike,
  request: Request
): Promise<{ user: UnifiedUserRow; token: string } | null> {
  const token = extractSessionToken(request);
  if (!token) return null;
  const session = await db
    .prepare('SELECT token, user_id, expires_at FROM user_sessions WHERE token = ?')
    .bind(token)
    .first<{ token: string; user_id: string; expires_at: string }>();
  if (!session) return null;
  if (session.expires_at && Date.parse(session.expires_at) < Date.now()) {
    await db.prepare('DELETE FROM user_sessions WHERE token = ?').bind(token).run();
    return null;
  }
  const user = await db
    .prepare('SELECT * FROM unified_users WHERE user_id = ?')
    .bind(session.user_id)
    .first<UnifiedUserRow>();
  if (!user) return null;
  return { user, token };
}

export async function createUserSession(
  db: D1DatabaseLike,
  userId: string,
  sourceApp: string,
  request: Request,
  env: CloudDbEnv
): Promise<{ token: string; setCookie: string }> {
  const token = randomHex(24);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  await db
    .prepare(
      'INSERT INTO user_sessions (token, user_id, source_app, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(token, userId, sourceApp.slice(0, 32), expiresAt, now.toISOString())
    .run();
  const setCookie = buildSsoSetCookie(token, request, env, false);
  return { token, setCookie };
}

export async function generateUniqueInviteCode(db: D1DatabaseLike): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = generateInviteCode();
    const exists = await db
      .prepare('SELECT user_id FROM unified_users WHERE invite_code = ?')
      .bind(code)
      .first<{ user_id: string }>();
    if (!exists) return code;
  }
  return `JY${randomHex(3).toUpperCase()}`;
}

export async function applyReferralCredit(
  db: D1DatabaseLike,
  inviteeUserId: string,
  refCodeRaw: string,
  policy: GrowthPolicy
): Promise<boolean> {
  const refCode = refCodeRaw.trim().toUpperCase().slice(0, 16);
  if (!refCode) return false;

  const referrer = await db
    .prepare('SELECT * FROM unified_users WHERE invite_code = ?')
    .bind(refCode)
    .first<UnifiedUserRow>();
  if (!referrer || referrer.user_id === inviteeUserId) return false;

  const already = await db
    .prepare('SELECT id FROM referral_events WHERE invitee_user_id = ?')
    .bind(inviteeUserId)
    .first<{ id: string }>();
  if (already) return false;

  const nowIso = new Date().toISOString();
  const eventId = `ref_${randomHex(8)}`;
  await db
    .prepare(
      'INSERT OR IGNORE INTO referral_events (id, referrer_user_id, invitee_user_id, invite_code, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(eventId, referrer.user_id, inviteeUserId, refCode, nowIso)
    .run();

  const nextInvited = Math.max(0, Number(referrer.invited_count) || 0) + 1;
  const baseMs = Math.max(
    Date.now(),
    referrer.free_unlimited_until ? Date.parse(referrer.free_unlimited_until) || 0 : 0
  );
  const nextFreeUntil = new Date(
    baseMs + policy.referralBonusDays * 24 * 60 * 60 * 1000
  ).toISOString();
  const nextAmbassador =
    nextInvited >= policy.ambassadorThreshold || Number(referrer.ambassador_level) >= 1 ? 1 : 0;
  const nextFriend = nextAmbassador ? 1 : Number(referrer.is_friend) || 0;
  const nextFriendStatus = nextAmbassador ? 'approved' : referrer.friend_status || 'none';
  const nextUnlockedPk = nextAmbassador ? 1 : Number(referrer.unlocked_all_pk) || 0;

  await db
    .prepare(
      `UPDATE unified_users
       SET invited_count = ?,
           free_unlimited_until = ?,
           ambassador_level = ?,
           is_friend = ?,
           friend_status = ?,
           unlocked_all_pk = ?,
           updated_at = ?
       WHERE user_id = ?`
    )
    .bind(
      nextInvited,
      nextFreeUntil,
      nextAmbassador,
      nextFriend,
      nextFriendStatus,
      nextUnlockedPk,
      nowIso,
      referrer.user_id
    )
    .run();

  // Grant invitee 1 newbie free revive trial ticket + permanently lock 1-level referrer_user_id & referred_by_code
  await db
    .prepare(
      `UPDATE unified_users
       SET referred_by_code = ?,
           referred_by_user_id = CASE WHEN COALESCE(referred_by_user_id, '') = '' THEN ? ELSE referred_by_user_id END,
           newbie_revive_left = CASE WHEN newbie_revive_left < 1 THEN 1 ELSE newbie_revive_left END,
           updated_at = ?
       WHERE user_id = ?`
    )
    .bind(refCode, referrer.user_id, nowIso, inviteeUserId)
    .run();

  return true;
}
