import { getApiBase } from './apiBase';
import { getStoredAuthToken } from './unifiedAuth';
import { getStoredTeacherToken, setStoredTeacherToken } from './cloudApi';

export interface CourseItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'course' | 'vip' | 'bundle';
  coverBadge: string;
  description: string;
  priceCents: number;
  originalPriceCents: number;
  grantsPro: boolean;
  grantsFriend: boolean;
  commissionType: 'percent' | 'fixed';
  commissionRateBp: number;
  commissionFixedCents: number;
  estimatedCommissionCents: number;
  rewardPoints: number;
  buyerPoints: number;
  salesCount: number;
  sortOrder: number;
  status: 'active' | 'archived';
  updatedAt?: string;
}

export interface CourseOrderItem {
  order_no: string;
  user_id?: string;
  buyer_name?: string;
  buyer_contact?: string;
  course_id: string;
  course_title: string;
  amount_cents: number;
  platform_fee_cents: number;
  payment_channel: 'manual_qr' | 'offline_store' | 'wechat_pay' | 'alipay';
  payment_proof_url?: string;
  buyer_note?: string;
  status: 'pending_pay' | 'submitted_proof' | 'paid' | 'cancelled' | 'refunded';
  referrer_user_id?: string;
  referrer_invite_code?: string;
  commission_cents: number;
  reward_points: number;
  commission_settled?: number;
  teacher_note?: string;
  paid_at?: string;
  created_at: string;
  updated_at?: string;
}

export interface PaymentConfig {
  mode: 'manual_qr';
  platformFeeRate: number;
  storeName: string;
  wechatId: string;
  phone: string;
  contactQrUrl: string;
  payQrWechatUrl: string;
  payQrAlipayUrl: string;
  payNoticeZh: string;
}

export interface ReferralWallet {
  inviteCode: string;
  referralUrl: string;
  invitedCount: number;
  pointsBalance: number;
  totalPointsEarned: number;
  commissionBalanceCents: number;
  totalCommissionCents: number;
  withdrawnCommissionCents: number;
  payoutAccount: string;
}

export interface RewardLedgerItem {
  id: string;
  entry_type: string;
  amount_cents: number;
  points_delta: number;
  order_no: string;
  payout_id: string;
  note: string;
  created_at: string;
}

export interface PayoutRequestItem {
  id: string;
  user_id: string;
  user_name: string;
  kind: 'cash' | 'points';
  amount_cents: number;
  points_amount: number;
  payout_method: 'wechat' | 'alipay' | 'store';
  payout_account: string;
  status: 'pending' | 'paid' | 'rejected';
  teacher_note: string;
  processed_at: string;
  created_at: string;
}

export interface CommerceAdminSummary {
  grossRevenueCents: number;
  platformFeeCents: number;
  netRevenueCents: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  submittedProofCount: number;
  totalCommissionCents: number;
  totalPointsIssued: number;
  pendingPayoutsCount: number;
  pendingPayoutCashCents: number;
}

export interface ReferrerRankItem {
  user_id: string;
  display_name: string;
  email: string;
  wechat_id: string;
  invite_code: string;
  invited_count: number;
  commission_balance_cents: number;
  total_commission_cents: number;
  withdrawn_commission_cents: number;
  points_balance: number;
  total_points_earned: number;
}

async function commerceFetch<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 12_000
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  const headers = new Headers(init.headers || {});
  const userTok = getStoredAuthToken();
  if (userTok && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${userTok}`);
  const teacherTok = getStoredTeacherToken();
  if (teacherTok && !headers.has('X-Teacher-Token')) headers.set('X-Teacher-Token', teacherTok);

  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...init,
      headers,
      credentials: 'include',
      signal: controller?.signal,
    });
    const text = await res.text();
    let parsed: T | undefined;
    try {
      parsed = text.trim() ? (JSON.parse(text) as T) : undefined;
    } catch {
      return { ok: false, status: res.status, error: `云端响应异常（HTTP ${res.status}）` };
    }
    const err = (parsed as { error?: string } | undefined)?.error;
    return { ok: res.ok, status: res.status, data: parsed, error: err };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return { ok: false, status: 0, error: isAbort ? '请求超时，请重试' : '网络连接失败，请稍后重试' };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export function formatYuan(cents: number): string {
  const n = (Number(cents) || 0) / 100;
  return Number.isInteger(n) ? `¥${n}` : `¥${n.toFixed(2)}`;
}

// =========================================================================
// Standalone Teacher Auth APIs
// =========================================================================
export async function checkTeacherSession(): Promise<{
  ok: boolean;
  authenticated: boolean;
  needsPasswordChange: boolean;
  hasEmailBackup: boolean;
  ownerEmailMasked: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    authenticated?: boolean;
    needsPasswordChange?: boolean;
    hasEmailBackup?: boolean;
    ownerEmailMasked?: string;
  }>('/api/teacher/auth', {}, 8_000);
  return {
    ok: Boolean(res.ok && res.data?.ok),
    authenticated: Boolean(res.data?.authenticated),
    needsPasswordChange: Boolean(res.data?.needsPasswordChange),
    hasEmailBackup: Boolean(res.data?.hasEmailBackup),
    ownerEmailMasked: res.data?.ownerEmailMasked || '',
  };
}

export async function loginTeacherWithPassword(password: string): Promise<{
  ok: boolean;
  needsPasswordChange?: boolean;
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    token?: string;
    needsPasswordChange?: boolean;
    error?: string;
  }>('/api/teacher/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', password }),
  });
  if (res.ok && res.data?.ok && res.data.token) {
    setStoredTeacherToken(res.data.token);
    return { ok: true, needsPasswordChange: res.data.needsPasswordChange };
  }
  return { ok: false, error: res.data?.error || res.error || '密码不正确' };
}

export async function sendTeacherOwnerEmailCode(): Promise<{
  ok: boolean;
  message?: string;
  cooldownSec?: number;
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    message?: string;
    cooldownSec?: number;
    error?: string;
  }>('/api/teacher/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'send_owner_code' }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    message: res.data?.message,
    cooldownSec: res.data?.cooldownSec,
    error: res.data?.error || res.error,
  };
}

export async function loginTeacherWithEmailCode(code: string): Promise<{
  ok: boolean;
  needsPasswordChange?: boolean;
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    token?: string;
    needsPasswordChange?: boolean;
    error?: string;
  }>('/api/teacher/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login_email_code', code }),
  });
  if (res.ok && res.data?.ok && res.data.token) {
    setStoredTeacherToken(res.data.token);
    return { ok: true, needsPasswordChange: res.data.needsPasswordChange };
  }
  return { ok: false, error: res.data?.error || res.error || '验证码不正确' };
}

export async function changeTeacherPassword(
  newPassword: string,
  ownerEmail?: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; message?: string; error?: string }>('/api/teacher/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'change_password', newPassword, ownerEmail }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    message: res.data?.message,
    error: res.data?.error || res.error,
  };
}

export async function logoutTeacherSession(): Promise<void> {
  await commerceFetch('/api/teacher/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'logout' }),
  });
  setStoredTeacherToken('');
}

// =========================================================================
// Student Course Shop & Referral Wallet APIs
// =========================================================================
export async function fetchCourseCatalog(): Promise<{
  ok: boolean;
  courses: CourseItem[];
  entitlements: { course_id: string; order_no: string; granted_at: string }[];
  myOrders: CourseOrderItem[];
  paymentConfig?: PaymentConfig;
  userReferral?: { inviteCode: string; referredByCode: string; hasReferrer: boolean };
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    courses?: CourseItem[];
    entitlements?: { course_id: string; order_no: string; granted_at: string }[];
    myOrders?: CourseOrderItem[];
    paymentConfig?: PaymentConfig;
    userReferral?: { inviteCode: string; referredByCode: string; hasReferrer: boolean };
    error?: string;
  }>('/api/commerce?action=catalog');
  return {
    ok: Boolean(res.ok && res.data?.ok),
    courses: res.data?.courses || [],
    entitlements: res.data?.entitlements || [],
    myOrders: res.data?.myOrders || [],
    paymentConfig: res.data?.paymentConfig,
    userReferral: res.data?.userReferral,
    error: res.data?.error || res.error,
  };
}

export async function createCourseOrder(payload: {
  courseId: string;
  paymentChannel?: 'manual_qr' | 'offline_store';
  buyerContact?: string;
  buyerNote?: string;
  refCode?: string;
}): Promise<{ ok: boolean; order?: CourseOrderItem; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; order?: CourseOrderItem; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create_order', ...payload }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    order: res.data?.order,
    error: res.data?.error || res.error,
  };
}

export async function submitOrderPaymentProof(payload: {
  orderNo: string;
  buyerContact?: string;
  buyerNote?: string;
  paymentProofUrl?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'submit_proof', ...payload }),
  });
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}

export async function cancelCourseOrder(orderNo: string): Promise<{ ok: boolean; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'cancel_order', orderNo }),
  });
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}

export async function fetchMyReferralWallet(): Promise<{
  ok: boolean;
  wallet?: ReferralWallet;
  directReferrals: { user_id: string; display_name: string; created_at: string }[];
  referredOrders: Partial<CourseOrderItem>[];
  ledger: RewardLedgerItem[];
  payouts: PayoutRequestItem[];
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    wallet?: ReferralWallet;
    directReferrals?: { user_id: string; display_name: string; created_at: string }[];
    referredOrders?: Partial<CourseOrderItem>[];
    ledger?: RewardLedgerItem[];
    payouts?: PayoutRequestItem[];
    error?: string;
  }>('/api/commerce?action=my_wallet');
  return {
    ok: Boolean(res.ok && res.data?.ok),
    wallet: res.data?.wallet,
    directReferrals: res.data?.directReferrals || [],
    referredOrders: res.data?.referredOrders || [],
    ledger: res.data?.ledger || [],
    payouts: res.data?.payouts || [],
    error: res.data?.error || res.error,
  };
}

export async function requestReferralPayout(payload: {
  kind: 'cash' | 'points';
  amountCents?: number;
  pointsAmount?: number;
  payoutMethod: 'wechat' | 'alipay' | 'store';
  payoutAccount: string;
}): Promise<{ ok: boolean; payoutId?: string; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; payoutId?: string; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'request_payout', ...payload }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    payoutId: res.data?.payoutId,
    error: res.data?.error || res.error,
  };
}

// =========================================================================
// Teacher Commerce & Referral Settlement Admin APIs
// =========================================================================
export async function fetchCommerceAdmin(): Promise<{
  ok: boolean;
  summary?: CommerceAdminSummary;
  courses: CourseItem[];
  orders: CourseOrderItem[];
  payouts: PayoutRequestItem[];
  referrers: ReferrerRankItem[];
  error?: string;
}> {
  const res = await commerceFetch<{
    ok?: boolean;
    summary?: CommerceAdminSummary;
    courses?: CourseItem[];
    orders?: CourseOrderItem[];
    payouts?: PayoutRequestItem[];
    referrers?: ReferrerRankItem[];
    error?: string;
  }>('/api/commerce?admin=1');
  return {
    ok: Boolean(res.ok && res.data?.ok),
    summary: res.data?.summary,
    courses: res.data?.courses || [],
    orders: res.data?.orders || [],
    payouts: res.data?.payouts || [],
    referrers: res.data?.referrers || [],
    error: res.data?.error || res.error,
  };
}

export async function adminUpsertCourse(payload: Partial<CourseItem>): Promise<{
  ok: boolean;
  course?: CourseItem;
  error?: string;
}> {
  const res = await commerceFetch<{ ok?: boolean; course?: CourseItem; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'admin_upsert_course', ...payload }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    course: res.data?.course,
    error: res.data?.error || res.error,
  };
}

export async function adminToggleCourseStatus(
  id: string,
  status: 'active' | 'archived'
): Promise<{ ok: boolean; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'admin_toggle_course_status', id, status }),
  });
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}

export async function adminConfirmCourseOrder(
  orderNo: string,
  teacherNote?: string
): Promise<{ ok: boolean; commissionCents?: number; rewardPoints?: number; error?: string }> {
  const res = await commerceFetch<{
    ok?: boolean;
    commissionCents?: number;
    rewardPoints?: number;
    error?: string;
  }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'admin_confirm_order', orderNo, teacherNote }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    commissionCents: res.data?.commissionCents,
    rewardPoints: res.data?.rewardPoints,
    error: res.data?.error || res.error,
  };
}

export async function adminCancelOrRefundOrder(
  orderNo: string,
  teacherNote?: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'admin_cancel_or_refund_order', orderNo, teacherNote }),
  });
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}

export async function adminProcessPayoutRequest(
  payoutId: string,
  decision: 'paid' | 'rejected',
  teacherNote?: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await commerceFetch<{ ok?: boolean; error?: string }>('/api/commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'admin_process_payout', payoutId, decision, teacherNote }),
  });
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}
