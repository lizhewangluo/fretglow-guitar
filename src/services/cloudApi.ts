import { getApiBase } from './apiBase';
import { getStoredAuthToken } from './unifiedAuth';

const TEACHER_TOKEN_KEY = 'fretglow_teacher_session_v2';

export function getStoredTeacherToken(): string {
  try {
    return (sessionStorage.getItem(TEACHER_TOKEN_KEY) || localStorage.getItem(TEACHER_TOKEN_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredTeacherToken(token: string): void {
  try {
    if (token) {
      sessionStorage.setItem(TEACHER_TOKEN_KEY, token);
      localStorage.setItem(TEACHER_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TEACHER_TOKEN_KEY);
      localStorage.removeItem(TEACHER_TOKEN_KEY);
    }
  } catch {
    /* ignore */
  }
}

export interface StoreSettings {
  id: string;
  store_name: string;
  store_region: string;
  store_address: string;
  wechat_id: string;
  phone: string;
  qr_target_url: string;
  qr_image_data_url: string;
  pay_qr_wechat_data_url?: string;
  pay_qr_alipay_data_url?: string;
  pay_notice_zh?: string;
  notice_zh: string;
  updated_at?: string;
}

export interface CloudHomeworkItem {
  id: string;
  classCode: string;
  title: string;
  songId: string;
  songKey: string;
  targetBpm: number;
  noteZh: string;
  dueDate: string;
  chords: string[];
  createdAt: string;
}

export interface CloudBookingItem {
  id: string;
  service_type: string;
  service_label: string;
  student_note: string;
  contact: string;
  status: 'pending' | 'contacted' | 'done';
  created_at: string;
}

export interface CloudStudentSummary {
  student_id: string;
  display_name: string;
  class_code: string;
  streak_days: number;
  sessions_this_week: number;
  total_minutes: number;
  checkups_passed: number;
  updated_at: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 'default',
  store_name: '佳茵乐器',
  store_region: '河北省邢台市临城县 · 佳茵乐器',
  store_address: '',
  wechat_id: 'Flining1990',
  phone: '15227661566',
  qr_target_url: 'https://app.031988.xyz',
  qr_image_data_url: '/wechat-qr.webp',
  notice_zh: '临城周边琴友欢迎带琴到店免费检测弦距、纠正手型，或预约民谣 / 古典 / 电吉他体验课。',
};

const DEFAULT_TIMEOUT_MS = 14_000;

interface JsonFetchResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

async function fetchJsonWithTimeout<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<JsonFetchResult<T>> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  const headers = new Headers(init.headers || {});
  const authTok = getStoredAuthToken();
  if (authTok && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${authTok}`);
  }
  const teacherTok = getStoredTeacherToken();
  if (teacherTok && !headers.has('X-Teacher-Token')) {
    headers.set('X-Teacher-Token', teacherTok);
  }
  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...init,
      headers,
      credentials: 'include',
      signal: controller?.signal,
    });
    const text = await res.text();
    const trimmed = text.trim();
    if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
      return {
        ok: false,
        status: res.status,
        error: '当前访问地址未挂载云端 /api 接口（请使用本机云端代理预览或已部署的云端域名）',
      };
    }
    let parsed: T | undefined;
    try {
      parsed = trimmed ? (JSON.parse(trimmed) as T) : undefined;
    } catch {
      return {
        ok: false,
        status: res.status,
        error: `云端返回格式异常（HTTP ${res.status}）`,
      };
    }
    const maybeErr = (parsed as { error?: string } | undefined)?.error;
    return { ok: res.ok, status: res.status, data: parsed, error: maybeErr };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      error: isAbort
        ? '连接云端超时（请稍后重试，或点击下方检查自定义云端地址）'
        : '无法连接云端服务器（请检查当前网络连接后重试）',
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; settings?: StoreSettings }>('/api/store', {}, 8_000);
  return res.ok && res.data?.ok && res.data.settings ? res.data.settings : null;
}

export async function saveStoreSettings(
  pin: string,
  settings: Partial<StoreSettings>
): Promise<{ ok: boolean; settings?: StoreSettings; error?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; settings?: StoreSettings; error?: string }>(
    '/api/store',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify(settings),
    },
    12_000
  );
  return {
    ok: Boolean(res.ok && res.data?.ok),
    settings: res.data?.settings,
    error: res.data?.error || res.error,
  };
}

export async function fetchHomeworkList(
  classCode: string,
  pin?: string
): Promise<CloudHomeworkItem[]> {
  const headers: Record<string, string> = {};
  if (pin) headers['X-Teacher-Pin'] = pin;
  const res = await fetchJsonWithTimeout<{ ok?: boolean; items?: CloudHomeworkItem[] }>(
    `/api/homework?classCode=${encodeURIComponent(classCode)}`,
    { headers },
    8_000
  );
  return res.ok && res.data?.ok && Array.isArray(res.data.items) ? res.data.items : [];
}

export async function createHomeworkAssignment(
  pin: string,
  payload: {
    classCode: string;
    title: string;
    songId: string;
    songKey: string;
    targetBpm: number;
    noteZh: string;
    dueDate: string;
    chords?: string[];
  }
): Promise<{ ok: boolean; item?: CloudHomeworkItem; error?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; item?: CloudHomeworkItem; error?: string }>(
    '/api/homework',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify(payload),
    },
    10_000
  );
  return {
    ok: Boolean(res.ok && res.data?.ok),
    item: res.data?.item,
    error: res.data?.error || res.error,
  };
}

export async function deleteHomeworkAssignment(
  pin: string,
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
    `/api/homework?id=${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: { 'X-Teacher-Pin': pin },
    },
    10_000
  );
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error || res.error };
}

export async function submitStoreBooking(payload: {
  serviceType: string;
  serviceLabel: string;
  studentNote: string;
  contact: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; id?: string; error?: string }>(
    '/api/bookings',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    10_000
  );
  return {
    ok: Boolean(res.ok && res.data?.ok),
    id: res.data?.id,
    error: res.data?.error || res.error || '离线模式，请复制下方预约凭证发给门店',
  };
}

export async function fetchBookingsAdmin(
  pin: string
): Promise<{ ok: boolean; items: CloudBookingItem[]; error?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; items?: CloudBookingItem[]; error?: string }>(
    '/api/bookings',
    { headers: { 'X-Teacher-Pin': pin } },
    9_000
  );
  return {
    ok: Boolean(res.ok && res.data?.ok),
    items: res.data?.items || [],
    error: res.data?.error || res.error,
  };
}

export async function updateBookingStatus(
  pin: string,
  id: string,
  status: 'pending' | 'contacted' | 'done'
): Promise<boolean> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean }>(
    '/api/bookings',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify({ id, status }),
    },
    9_000
  );
  return Boolean(res.ok && res.data?.ok);
}

export async function pullStudentCloudSync(studentId: string): Promise<{
  found: boolean;
  stats?: Record<string, unknown>;
  displayName?: string;
  updatedAt?: string;
}> {
  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    found?: boolean;
    profile?: { stats?: Record<string, unknown>; displayName?: string; updatedAt?: string };
  }>(`/api/sync?studentId=${encodeURIComponent(studentId)}`, {}, 8_000);
  if (res.ok && res.data?.ok && res.data.found && res.data.profile) {
    return {
      found: true,
      stats: res.data.profile.stats,
      displayName: res.data.profile.displayName,
      updatedAt: res.data.profile.updatedAt,
    };
  }
  return { found: false };
}

export async function pushStudentCloudSync(payload: {
  studentId: string;
  displayName: string;
  classCode?: string;
  phone?: string;
  stats: unknown;
}): Promise<{ ok: boolean; updatedAt?: string }> {
  const res = await fetchJsonWithTimeout<{ ok?: boolean; updatedAt?: string }>(
    '/api/sync',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    8_000
  );
  return { ok: Boolean(res.ok && res.data?.ok), updatedAt: res.data?.updatedAt };
}

export async function fetchStudentRosterAdmin(
  pin: string,
  classCode?: string
): Promise<{ ok: boolean; students: CloudStudentSummary[]; error?: string }> {
  const q = classCode ? `&classCode=${encodeURIComponent(classCode)}` : '';
  const res = await fetchJsonWithTimeout<{ ok?: boolean; students?: CloudStudentSummary[]; error?: string }>(
    `/api/sync?roster=1${q}`,
    { headers: { 'X-Teacher-Pin': pin } },
    9_000
  );
  return {
    ok: Boolean(res.ok && res.data?.ok),
    students: res.data?.students || [],
    error: res.data?.error || res.error,
  };
}
