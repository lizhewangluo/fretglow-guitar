import {
  jsonResponse,
  optionsResponse,
  type CloudDbEnv,
} from '../../server/d1Types';
import { isTeacherAuthorizedAsync } from '../../server/teacherAuth';

interface HomeworkRow {
  id: string;
  class_code: string;
  title: string;
  song_id: string;
  song_key: string;
  target_bpm: number;
  note_zh: string;
  due_date: string;
  chords_json: string;
  active: number;
  created_at: string;
}

export const onRequestGet = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  try {
    if (!context.env.DB) {
      return jsonResponse({ ok: true, items: [], source: 'fallback' });
    }
    const url = new URL(context.request.url);
    const rawCode = (url.searchParams.get('classCode') || 'JIAYIN2026').trim().toUpperCase();
    const wantAll = rawCode === 'ALL' && (await isTeacherAuthorizedAsync(context.request, context.env));

    const res = wantAll
      ? await context.env.DB.prepare(
          'SELECT * FROM homework_assignments WHERE active = 1 ORDER BY created_at DESC LIMIT 60'
        ).all<HomeworkRow>()
      : await context.env.DB.prepare(
          'SELECT * FROM homework_assignments WHERE active = 1 AND class_code = ? ORDER BY created_at DESC LIMIT 30'
        )
          .bind(rawCode)
          .all<HomeworkRow>();

    const items = (res.results || []).map((r) => {
      let chords: string[] = [];
      try {
        const parsed = JSON.parse(r.chords_json || '[]');
        if (Array.isArray(parsed)) chords = parsed.map(String);
      } catch {
        /* ignore */
      }
      return {
        id: r.id,
        classCode: r.class_code,
        title: r.title,
        songId: r.song_id,
        songKey: r.song_key,
        targetBpm: r.target_bpm,
        noteZh: r.note_zh,
        dueDate: r.due_date,
        chords,
        createdAt: r.created_at,
      };
    });

    return jsonResponse({ ok: true, classCode: rawCode, items, source: 'd1' }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'homework_get_err', error: String(err) }));
    return jsonResponse({ ok: false, items: [], error: '读取作业失败' }, 500, context.request);
  }
};

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
    return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const body = (await context.request.json()) as {
      classCode?: string;
      title?: string;
      songId?: string;
      songKey?: string;
      targetBpm?: number;
      noteZh?: string;
      dueDate?: string;
      chords?: string[];
    };

    const classCode = (body.classCode || 'JIAYIN2026').trim().toUpperCase().slice(0, 32);
    const title = (body.title || '').trim().slice(0, 120);
    if (!title) {
      return jsonResponse({ ok: false, error: '请填写作业标题' }, 400);
    }

    const id = `hw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const songId = (body.songId || 'canon-c').trim().slice(0, 64);
    const songKey = (body.songKey || 'C').trim().slice(0, 12);
    const targetBpm = Math.max(40, Math.min(200, Math.round(Number(body.targetBpm) || 76)));
    const noteZh = (body.noteZh || '').trim().slice(0, 300);
    const dueDate = (body.dueDate || '本周日').trim().slice(0, 32);
    const chords = Array.isArray(body.chords) ? body.chords.slice(0, 32) : [];
    const createdAt = new Date().toISOString();

    await context.env.DB.prepare(
      `INSERT INTO homework_assignments (
        id, class_code, title, song_id, song_key, target_bpm, note_zh, due_date, chords_json, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
      .bind(id, classCode, title, songId, songKey, targetBpm, noteZh, dueDate, JSON.stringify(chords), createdAt)
      .run();

    return jsonResponse({
      ok: true,
      item: { id, classCode, title, songId, songKey, targetBpm, noteZh, dueDate, chords, createdAt },
    }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'homework_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '发布作业失败' }, 500, context.request);
  }
};

export const onRequestDelete = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!(await isTeacherAuthorizedAsync(context.request, context.env))) {
    return jsonResponse({ ok: false, error: '请先登录老师后台' }, 401, context.request);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503, context.request);
  }

  try {
    const url = new URL(context.request.url);
    const id = (url.searchParams.get('id') || '').trim();
    if (!id) return jsonResponse({ ok: false, error: '缺少作业 ID' }, 400, context.request);

    await context.env.DB.prepare('UPDATE homework_assignments SET active = 0 WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true, deletedId: id }, 200, context.request);
  } catch (err) {
    console.error(JSON.stringify({ event: 'homework_del_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '删除作业失败' }, 500, context.request);
  }
};

export const onRequestOptions = async (context: { request: Request }): Promise<Response> =>
  optionsResponse(context.request);
