import { getApiBase } from './apiBase';

export interface StoreSettings {
  id: string;
  store_name: string;
  store_region: string;
  store_address: string;
  wechat_id: string;
  phone: string;
  qr_target_url: string;
  qr_image_data_url: string;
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
  wechat_id: '',
  phone: '',
  qr_target_url: 'https://fretglow-guitar.pages.dev',
  qr_image_data_url: '',
  notice_zh: '临城周边琴友欢迎带琴到店免费检测弦距、纠正手型，或预约民谣 / 古典 / 电吉他体验课。',
};

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  try {
    const res = await fetch(`${getApiBase()}/api/store`);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; settings?: StoreSettings };
    return data.ok && data.settings ? data.settings : null;
  } catch {
    return null;
  }
}

export async function saveStoreSettings(
  pin: string,
  settings: Partial<StoreSettings>
): Promise<{ ok: boolean; settings?: StoreSettings; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify(settings),
    });
    const data = (await res.json()) as { ok?: boolean; settings?: StoreSettings; error?: string };
    return { ok: Boolean(res.ok && data.ok), settings: data.settings, error: data.error };
  } catch {
    return { ok: false, error: '网络请求失败，请检查网络连接' };
  }
}

export async function fetchHomeworkList(
  classCode: string,
  pin?: string
): Promise<CloudHomeworkItem[]> {
  try {
    const headers: Record<string, string> = {};
    if (pin) headers['X-Teacher-Pin'] = pin;
    const res = await fetch(
      `${getApiBase()}/api/homework?classCode=${encodeURIComponent(classCode)}`,
      { headers }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; items?: CloudHomeworkItem[] };
    return data.ok && Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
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
  try {
    const res = await fetch(`${getApiBase()}/api/homework`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; item?: CloudHomeworkItem; error?: string };
    return { ok: Boolean(res.ok && data.ok), item: data.item, error: data.error };
  } catch {
    return { ok: false, error: '网络请求失败' };
  }
}

export async function deleteHomeworkAssignment(
  pin: string,
  id: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/homework?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-Teacher-Pin': pin },
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: Boolean(res.ok && data.ok), error: data.error };
  } catch {
    return { ok: false, error: '网络请求失败' };
  }
}

export async function submitStoreBooking(payload: {
  serviceType: string;
  serviceLabel: string;
  studentNote: string;
  contact: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; id?: string; error?: string };
    return { ok: Boolean(res.ok && data.ok), id: data.id, error: data.error };
  } catch {
    return { ok: false, error: '离线模式，请复制下方预约凭证发给门店' };
  }
}

export async function fetchBookingsAdmin(
  pin: string
): Promise<{ ok: boolean; items: CloudBookingItem[]; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/bookings`, {
      headers: { 'X-Teacher-Pin': pin },
    });
    const data = (await res.json()) as { ok?: boolean; items?: CloudBookingItem[]; error?: string };
    return { ok: Boolean(res.ok && data.ok), items: data.items || [], error: data.error };
  } catch {
    return { ok: false, items: [], error: '网络请求失败' };
  }
}

export async function updateBookingStatus(
  pin: string,
  id: string,
  status: 'pending' | 'contacted' | 'done'
): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBase()}/api/bookings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Teacher-Pin': pin },
      body: JSON.stringify({ id, status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pullStudentCloudSync(studentId: string): Promise<{
  found: boolean;
  stats?: Record<string, unknown>;
  displayName?: string;
  updatedAt?: string;
}> {
  try {
    const res = await fetch(`${getApiBase()}/api/sync?studentId=${encodeURIComponent(studentId)}`);
    if (!res.ok) return { found: false };
    const data = (await res.json()) as {
      ok?: boolean;
      found?: boolean;
      profile?: { stats?: Record<string, unknown>; displayName?: string; updatedAt?: string };
    };
    if (data.ok && data.found && data.profile) {
      return {
        found: true,
        stats: data.profile.stats,
        displayName: data.profile.displayName,
        updatedAt: data.profile.updatedAt,
      };
    }
    return { found: false };
  } catch {
    return { found: false };
  }
}

export async function pushStudentCloudSync(payload: {
  studentId: string;
  displayName: string;
  classCode?: string;
  phone?: string;
  stats: unknown;
}): Promise<{ ok: boolean; updatedAt?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { ok?: boolean; updatedAt?: string };
    return { ok: Boolean(data.ok), updatedAt: data.updatedAt };
  } catch {
    return { ok: false };
  }
}

export async function fetchStudentRosterAdmin(
  pin: string,
  classCode?: string
): Promise<{ ok: boolean; students: CloudStudentSummary[]; error?: string }> {
  try {
    const q = classCode ? `&classCode=${encodeURIComponent(classCode)}` : '';
    const res = await fetch(`${getApiBase()}/api/sync?roster=1${q}`, {
      headers: { 'X-Teacher-Pin': pin },
    });
    const data = (await res.json()) as { ok?: boolean; students?: CloudStudentSummary[]; error?: string };
    return { ok: Boolean(res.ok && data.ok), students: data.students || [], error: data.error };
  } catch {
    return { ok: false, students: [], error: '网络请求失败' };
  }
}
