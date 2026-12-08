import {
  jsonResponse,
  optionsResponse,
  type CloudDbEnv,
} from '../../server/d1Types';
import { getSessionUser } from '../../server/authHelpers';
import { isTeacherAuthorizedAsync } from '../../server/teacherAuth';

interface StudentRow {
  student_id: string;
  display_name: string;
  class_code: string;
  phone: string;
  streak_days: number;
  sessions_this_week: number;
  total_minutes: number;
  checkups_passed: number;
  stats_json: string;
  updated_at: string;
}

export const onRequestGet = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503);
  }

  try {
    const url = new URL(context.request.url);
    const roster = url.searchParams.get('roster');

    if (roster === '1') {
      if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
        return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
      }
      const classCode = (url.searchParams.get('classCode') || '').trim().toUpperCase();
      const res = classCode
        ? await context.env.DB.prepare(
            `SELECT student_id, display_name, class_code, streak_days, sessions_this_week, total_minutes, checkups_passed, updated_at
             FROM student_profiles WHERE class_code = ? ORDER BY total_minutes DESC, updated_at DESC LIMIT 80`
          )
            .bind(classCode)
            .all<Omit<StudentRow, 'phone' | 'stats_json'>>()
        : await context.env.DB.prepare(
            `SELECT student_id, display_name, class_code, streak_days, sessions_this_week, total_minutes, checkups_passed, updated_at
             FROM student_profiles ORDER BY updated_at DESC LIMIT 80`
          ).all<Omit<StudentRow, 'phone' | 'stats_json'>>();
      return jsonResponse({ ok: true, students: res.results || [] }, 200, context.request);
    }

    const session = await getSessionUser(context.env.DB, context.request);
    if (!session) {
      return jsonResponse({ ok: false, error: '请先登录账号' }, 401, context.request);
    }
    const studentId = `uid:${session.user.user_id}`;

    const row = await context.env.DB.prepare('SELECT * FROM student_profiles WHERE student_id = ?')
      .bind(studentId)
      .first<StudentRow>();

    if (!row) {
      return jsonResponse({ ok: true, found: false }, 200, context.request);
    }

    let stats: unknown = null;
    try {
      stats = JSON.parse(row.stats_json);
    } catch {
      stats = null;
    }
    return jsonResponse({
      ok: true,
      found: true,
      profile: {
        studentId: row.student_id,
        displayName: row.display_name,
        classCode: row.class_code,
        stats,
        updatedAt: row.updated_at,
      },
    }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'sync_get_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '读取云端进度失败' }, 500, context.request);
  }
};

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  const session = await getSessionUser(context.env.DB, context.request);
  if (!session) {
    return jsonResponse({ ok: false, error: '请先登录账号' }, 401, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      studentId?: string;
      displayName?: string;
      classCode?: string;
      phone?: string;
      stats?: {
        streakDays?: number;
        sessionsThisWeek?: number;
        checkupsPassed?: number;
        minutesByCategory?: Record<string, number>;
        [key: string]: unknown;
      };
    };

    const studentId = `uid:${session.user.user_id}`;
    if (!body.stats) {
      return jsonResponse({ ok: false, error: '缺少 stats' }, 400, context.request);
    }

    const statsStr = JSON.stringify(body.stats);
    if (statsStr.length > 200_000) {
      return jsonResponse({ ok: false, error: '同步数据过大' }, 413, context.request);
    }

    const displayName = (body.displayName || session.user.display_name || '吉他学员').trim().slice(0, 60);
    const classCode = (body.classCode || session.user.student_class_code || '').trim().toUpperCase().slice(0, 32);
    const phone = (session.user.phone || '').trim().slice(0, 32);
    const streakDays = Math.max(0, Math.round(Number(body.stats.streakDays) || 1));
    const sessions = Math.max(0, Math.round(Number(body.stats.sessionsThisWeek) || 0));
    const checkups = Math.max(0, Math.round(Number(body.stats.checkupsPassed) || 0));
    const minsMap = body.stats.minutesByCategory || {};
    const totalMins = Object.values(minsMap).reduce((sum, v) => sum + (Number(v) || 0), 0);
    const updatedAt = new Date().toISOString();

    await context.env.DB.prepare(
      `INSERT INTO student_profiles (
        student_id, display_name, class_code, phone, streak_days, sessions_this_week, total_minutes, checkups_passed, stats_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(student_id) DO UPDATE SET
        display_name = excluded.display_name,
        class_code = excluded.class_code,
        phone = CASE WHEN excluded.phone != '' THEN excluded.phone ELSE student_profiles.phone END,
        streak_days = excluded.streak_days,
        sessions_this_week = excluded.sessions_this_week,
        total_minutes = excluded.total_minutes,
        checkups_passed = excluded.checkups_passed,
        stats_json = excluded.stats_json,
        updated_at = excluded.updated_at`
    )
      .bind(studentId, displayName, classCode, phone, streakDays, sessions, totalMins, checkups, statsStr, updatedAt)
      .run();

    return jsonResponse({ ok: true, studentId, updatedAt }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'sync_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '云端同步失败' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
