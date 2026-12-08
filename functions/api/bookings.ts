import {
  jsonResponse,
  optionsResponse,
  type CloudDbEnv,
} from '../../server/d1Types';
import { isTeacherAuthorizedAsync } from '../../server/teacherAuth';

interface BookingRow {
  id: string;
  service_type: string;
  service_label: string;
  student_note: string;
  contact: string;
  status: string;
  created_at: string;
}

const bookingRateMap = new Map<string, { count: number; resetAt: number }>();

function checkBookingLimit(request: Request, maxPerMin = 8): boolean {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  const entry = bookingRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    bookingRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!checkBookingLimit(context.request, 8)) {
    return jsonResponse({ ok: false, error: '提交过于频繁，请稍后再试' }, 429);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503);
  }

  try {
    const body = (await context.request.json()) as {
      serviceType?: string;
      serviceLabel?: string;
      studentNote?: string;
      contact?: string;
    };

    const id = `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const serviceType = (body.serviceType || 'checkup').trim().slice(0, 32);
    const serviceLabel = (body.serviceLabel || '免费到店手型体检 & 弦距检测').trim().slice(0, 120);
    const studentNote = (body.studentNote || '零基础').trim().slice(0, 200);
    const contact = (body.contact || '到店沟通').trim().slice(0, 100);
    const createdAt = new Date().toISOString();

    await context.env.DB.prepare(
      `INSERT INTO store_bookings (id, service_type, service_label, student_note, contact, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`
    )
      .bind(id, serviceType, serviceLabel, studentNote, contact, createdAt)
      .run();

    return jsonResponse({ ok: true, id, createdAt });
  } catch (err) {
    console.error(JSON.stringify({ event: 'booking_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '提交预约失败' }, 500);
  }
};

export const onRequestGet = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
    return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const res = await context.env.DB.prepare(
      'SELECT * FROM store_bookings ORDER BY created_at DESC LIMIT 60'
    ).all<BookingRow>();
    return jsonResponse({ ok: true, items: res.results || [] }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'booking_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '读取预约列表失败' }, 500, context.request);
  }
};

export const onRequestPatch = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
    return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const body = (await context.request.json()) as { id?: string; status?: string };
    const id = (body.id || '').trim();
    const status = body.status === 'done' ? 'done' : body.status === 'contacted' ? 'contacted' : 'pending';
    if (!id) return jsonResponse({ ok: false, error: '缺少预约 ID' }, 400, context.request);

    await context.env.DB.prepare('UPDATE store_bookings SET status = ? WHERE id = ?').bind(status, id).run();
    return jsonResponse({ ok: true, id, status }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'booking_patch_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '更新预约状态失败' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
