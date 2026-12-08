import { getApiBase } from './apiBase';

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
  referredByUserId?: string;
  invitedCount: number;
  pointsBalance?: number;
  totalPointsEarned?: number;
  commissionBalanceCents?: number;
  totalCommissionCents?: number;
  withdrawnCommissionCents?: number;
  payoutAccount?: string;
  ambassadorLevel: number;
  freeUnlimitedUntil: string;
  unlockedAllPk: boolean;
  reviveStatus: ReviveStatus;
  createdAt: string;
  lastLoginAt: string;
}

export interface GrowthPolicyAdmin {
  friendPasscodes: string[];
  dailyFreeRevives: number;
  shareUnlocksDailyUnlimited: boolean;
  referralBonusDays: number;
  ambassadorThreshold: number;
  updatedAt?: string;
}

export interface GrowthAdminStats {
  totalUsers: number;
  friendCount: number;
  pendingCount: number;
  ambassadorCount: number;
  totalReferrals: number;
  totalShares: number;
  totalRevives: number;
}

const AUTH_TOKEN_KEY = 'jiayin_unified_token_v1';
const PENDING_REF_KEY = 'jiayin_pending_ref_v1';
export const WORD_PK_WEB_BASE = 'https://pk.031988.xyz';

export function getStoredAuthToken(): string {
  try {
    return (localStorage.getItem(AUTH_TOKEN_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function getStoredPendingRef(): string {
  try {
    return (localStorage.getItem(PENDING_REF_KEY) || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

export function clearStoredPendingRef(): void {
  try {
    localStorage.removeItem(PENDING_REF_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Captures incoming ?sso=<token> or ?ref=<inviteCode> from cross-app handoff or fission posters,
 * persists them safely, and scrubs ?sso= from the browser address bar.
 */
export function captureIncomingSsoAndRef(): { ssoToken: string; refCode: string } {
  if (typeof window === 'undefined') return { ssoToken: '', refCode: '' };
  let ssoToken = '';
  let refCode = '';
  try {
    const url = new URL(window.location.href);
    const incomingSso = (url.searchParams.get('sso') || '').trim();
    const incomingRef = (url.searchParams.get('ref') || '').trim().toUpperCase().slice(0, 16);
    if (incomingSso) {
      ssoToken = incomingSso;
      setStoredAuthToken(incomingSso);
      url.searchParams.delete('sso');
      window.history.replaceState({}, '', url.toString());
    }
    if (incomingRef) {
      refCode = incomingRef;
      localStorage.setItem(PENDING_REF_KEY, incomingRef);
    }
  } catch {
    /* ignore */
  }
  return { ssoToken: ssoToken || getStoredAuthToken(), refCode: refCode || getStoredPendingRef() };
}

export function buildWordPkSsoUrl(inviteCode?: string): string {
  const token = getStoredAuthToken();
  const url = new URL(WORD_PK_WEB_BASE);
  if (token) {
    url.searchParams.set('sso', token);
  } else if (inviteCode) {
    url.searchParams.set('ref', inviteCode);
  }
  return url.toString();
}

export function buildPersonalReferralUrl(inviteCode: string): string {
  return `https://app.031988.xyz/?ref=${encodeURIComponent(inviteCode)}`;
}

export function buildWordPkReferralUrl(inviteCode: string): string {
  return `${WORD_PK_WEB_BASE}/?ref=${encodeURIComponent(inviteCode)}`;
}

async function authFetch<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 12_000
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const token = getStoredAuthToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  try {
    const teacherTok = (sessionStorage.getItem('fretglow_teacher_session_v2') || localStorage.getItem('fretglow_teacher_session_v2') || '').trim();
    if (teacherTok && !headers.has('X-Teacher-Token')) {
      headers.set('X-Teacher-Token', teacherTok);
    }
  } catch {
    /* ignore */
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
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
    return {
      ok: false,
      status: 0,
      error: isAbort ? '连接云端超时，请重试' : '网络连接失败，请稍后重试',
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchWechatOauthStatus(): Promise<{ configured: boolean; mode: 'mp' | 'open' | 'quick' }> {
  const res = await authFetch<{ ok?: boolean; configured?: boolean; mode?: 'mp' | 'open' | 'quick' }>(
    '/api/auth/wechat?action=status',
    {},
    6_000
  );
  return {
    configured: Boolean(res.ok && res.data?.configured),
    mode: res.data?.mode || 'quick',
  };
}

export function getWechatOauthStartUrl(returnTo: string): string {
  const ref = getStoredPendingRef();
  const base = getApiBase() || 'https://api.031988.xyz';
  const u = new URL(`${base}/api/auth/wechat`);
  u.searchParams.set('action', 'start');
  u.searchParams.set('returnTo', returnTo);
  u.searchParams.set('sourceApp', 'fretglow');
  if (ref) u.searchParams.set('ref', ref);
  return u.toString();
}

export async function fetchAuthMe(): Promise<{
  authenticated: boolean;
  user: PublicUnifiedUser | null;
  token?: string;
  networkError?: boolean;
}> {
  const res = await authFetch<{
    ok?: boolean;
    authenticated?: boolean;
    user?: PublicUnifiedUser | null;
    token?: string;
  }>('/api/auth/me', {}, 8_000);
  if (res.ok && res.data?.ok && res.data.authenticated && res.data.user) {
    if (res.data.token) setStoredAuthToken(res.data.token);
    return { authenticated: true, user: res.data.user, token: res.data.token, networkError: false };
  }
  return { authenticated: false, user: null, networkError: res.status === 0 || res.status >= 500 };
}

export async function sendEmailAuthCode(
  email: string,
  purpose: 'register' | 'login' | 'reset'
): Promise<{ ok: boolean; message?: string; cooldownSec?: number; error?: string }> {
  const res = await authFetch<{
    ok?: boolean;
    message?: string;
    cooldownSec?: number;
    error?: string;
  }>('/api/auth/email/send-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, purpose }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    message: res.data?.message,
    cooldownSec: res.data?.cooldownSec,
    error: res.data?.error || res.error,
  };
}

export async function registerByEmail(payload: {
  email: string;
  code: string;
  password: string;
  displayName?: string;
  wechatId?: string;
  sourceApp?: string;
}): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  token?: string;
  referralApplied?: boolean;
  error?: string;
}> {
  const refCode = getStoredPendingRef();
  const res = await authFetch<{
    ok?: boolean;
    user?: PublicUnifiedUser;
    token?: string;
    referralApplied?: boolean;
    error?: string;
  }>('/api/auth/email/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      refCode: refCode || undefined,
      sourceApp: payload.sourceApp || 'fretglow',
    }),
  });
  if (res.ok && res.data?.ok && res.data.user && res.data.token) {
    setStoredAuthToken(res.data.token);
    clearStoredPendingRef();
    return {
      ok: true,
      user: res.data.user,
      token: res.data.token,
      referralApplied: res.data.referralApplied,
    };
  }
  return { ok: false, error: res.data?.error || res.error || '注册失败' };
}

export async function loginByEmail(payload: {
  email: string;
  password?: string;
  code?: string;
  sourceApp?: string;
}): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  token?: string;
  error?: string;
}> {
  const res = await authFetch<{
    ok?: boolean;
    user?: PublicUnifiedUser;
    token?: string;
    error?: string;
  }>('/api/auth/email/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      sourceApp: payload.sourceApp || 'fretglow',
    }),
  });
  if (res.ok && res.data?.ok && res.data.user && res.data.token) {
    setStoredAuthToken(res.data.token);
    return { ok: true, user: res.data.user, token: res.data.token };
  }
  return { ok: false, error: res.data?.error || res.error || '登录失败' };
}

export async function resetPasswordByEmail(payload: {
  email: string;
  code: string;
  newPassword: string;
  sourceApp?: string;
}): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  token?: string;
  error?: string;
}> {
  const res = await authFetch<{
    ok?: boolean;
    user?: PublicUnifiedUser;
    token?: string;
    error?: string;
  }>('/api/auth/email/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      sourceApp: payload.sourceApp || 'fretglow',
    }),
  });
  if (res.ok && res.data?.ok && res.data.user && res.data.token) {
    setStoredAuthToken(res.data.token);
    return { ok: true, user: res.data.user, token: res.data.token };
  }
  return { ok: false, error: res.data?.error || res.error || '重置密码失败' };
}

export async function bindStudentClassCode(classCode: string): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  error?: string;
}> {
  const res = await authFetch<{ ok?: boolean; user?: PublicUnifiedUser; error?: string }>('/api/auth/me', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'bind_student_class', classCode }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    user: res.data?.user,
    error: res.data?.error || res.error,
  };
}

export async function loginUnified(payload: {
  mode: 'phone' | 'wechat' | 'student';
  phone?: string;
  wechatId?: string;
  displayName?: string;
  classCode?: string;
  sourceApp?: string;
}): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  token?: string;
  isNewUser?: boolean;
  referralApplied?: boolean;
  error?: string;
}> {
  const refCode = getStoredPendingRef();
  const res = await authFetch<{
    ok?: boolean;
    user?: PublicUnifiedUser;
    token?: string;
    isNewUser?: boolean;
    referralApplied?: boolean;
    error?: string;
  }>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      refCode: refCode || undefined,
      sourceApp: payload.sourceApp || 'fretglow',
    }),
  });
  if (res.ok && res.data?.ok && res.data.user && res.data.token) {
    setStoredAuthToken(res.data.token);
    clearStoredPendingRef();
    return {
      ok: true,
      user: res.data.user,
      token: res.data.token,
      isNewUser: res.data.isNewUser,
      referralApplied: res.data.referralApplied,
    };
  }
  return { ok: false, error: res.data?.error || res.error || '登录失败' };
}

export async function logoutUnified(): Promise<void> {
  await authFetch('/api/auth/me', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'logout' }),
  });
  setStoredAuthToken('');
}

export async function verifyFriendPasscode(code: string): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  error?: string;
}> {
  const res = await authFetch<{ ok?: boolean; user?: PublicUnifiedUser; error?: string }>('/api/growth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'verify_friend_code', code }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    user: res.data?.user,
    error: res.data?.error || res.error,
  };
}

export async function applyFriendVerification(wechatId: string): Promise<{
  ok: boolean;
  user?: PublicUnifiedUser;
  error?: string;
}> {
  const res = await authFetch<{ ok?: boolean; user?: PublicUnifiedUser; error?: string }>('/api/growth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'apply_friend', wechatId }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    user: res.data?.user,
    error: res.data?.error || res.error,
  };
}

export async function fetchGrowthAdmin(pin: string): Promise<{
  ok: boolean;
  users: PublicUnifiedUser[];
  stats?: GrowthAdminStats;
  policy?: GrowthPolicyAdmin;
  error?: string;
}> {
  const res = await authFetch<{
    ok?: boolean;
    users?: PublicUnifiedUser[];
    stats?: GrowthAdminStats;
    policy?: GrowthPolicyAdmin;
    error?: string;
  }>('/api/growth?admin=1', {
    headers: { 'X-Teacher-Pin': pin },
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    users: res.data?.users || [],
    stats: res.data?.stats,
    policy: res.data?.policy,
    error: res.data?.error || res.error,
  };
}

export async function adminSetUserFriend(
  pin: string,
  userId: string,
  isFriend: boolean
): Promise<{ ok: boolean; user?: PublicUnifiedUser; error?: string }> {
  const res = await authFetch<{ ok?: boolean; user?: PublicUnifiedUser; error?: string }>('/api/growth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
    body: JSON.stringify({ action: 'admin_set_friend', userId, isFriend }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    user: res.data?.user,
    error: res.data?.error || res.error,
  };
}

export async function adminUpdateGrowthPolicy(
  pin: string,
  policy: Partial<GrowthPolicyAdmin>
): Promise<{ ok: boolean; policy?: GrowthPolicyAdmin; error?: string }> {
  const res = await authFetch<{ ok?: boolean; policy?: GrowthPolicyAdmin; error?: string }>('/api/growth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
    body: JSON.stringify({ action: 'admin_update_policy', ...policy }),
  });
  return {
    ok: Boolean(res.ok && res.data?.ok),
    policy: res.data?.policy,
    error: res.data?.error || res.error,
  };
}
