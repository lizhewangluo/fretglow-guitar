import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';

interface BandRoomStatePayload {
  code: string;
  songId: string;
  playing: boolean;
  curIdx: number;
  bpm: number;
  playKey: string;
  capo: number;
  loopSectionIdx: number | null;
  leaderName: string;
  revision: number;
  updatedAtMs: number;
}

// Lightweight in-memory fallback when D1 isn't bound (local preview / single isolate)
const memRooms = new Map<string, BandRoomStatePayload>();

let tableEnsured = false;

async function ensureRoomsTable(env: CloudDbEnv): Promise<boolean> {
  if (!env.DB) return false;
  if (tableEnsured) return true;
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS band_sync_rooms (
         room_code TEXT PRIMARY KEY,
         state_json TEXT NOT NULL,
         updated_at_ms INTEGER NOT NULL
       )`
    ).run();
    tableEnsured = true;
    return true;
  } catch {
    return false;
  }
}

export const onRequestOptions = async (context: { request: Request }): Promise<Response> => {
  return optionsResponse(context.request);
};

export const onRequestGet = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  const url = new URL(context.request.url);
  const code = (url.searchParams.get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (code.length < 4) {
    return jsonResponse({ ok: false, error: '无效房间码' }, 400, context.request);
  }

  let room: BandRoomStatePayload | null = null;
  if (await ensureRoomsTable(context.env)) {
    try {
      const row = await context.env.DB!.prepare(
        'SELECT state_json FROM band_sync_rooms WHERE room_code = ?'
      )
        .bind(code)
        .first<{ state_json: string }>();
      if (row?.state_json) {
        room = JSON.parse(row.state_json) as BandRoomStatePayload;
      }
    } catch {
      /* fallback to memory */
    }
  }
  if (!room) {
    room = memRooms.get(code) ?? null;
  }

  if (!room) {
    return jsonResponse({ ok: true, found: false, serverNowMs: Date.now() }, 200, context.request);
  }

  // Expire idle rooms older than 6 hours
  if (Date.now() - room.updatedAtMs > 6 * 3600 * 1000) {
    memRooms.delete(code);
    return jsonResponse({ ok: true, found: false, serverNowMs: Date.now() }, 200, context.request);
  }

  return jsonResponse({ ok: true, found: true, room, serverNowMs: Date.now() }, 200, context.request);
};

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  try {
    const body = (await context.request.json()) as Partial<BandRoomStatePayload>;
    const code = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);
    if (code.length < 4) {
      return jsonResponse({ ok: false, error: '房间码至少 4 位' }, 400, context.request);
    }

    const nowMs = Date.now();
    const state: BandRoomStatePayload = {
      code,
      songId: String(body.songId || '').slice(0, 80),
      playing: Boolean(body.playing),
      curIdx: Math.max(0, Math.min(999, Math.round(Number(body.curIdx) || 0))),
      bpm: Math.max(40, Math.min(220, Math.round(Number(body.bpm) || 92))),
      playKey: String(body.playKey || 'C').slice(0, 8),
      capo: Math.max(0, Math.min(9, Math.round(Number(body.capo) || 0))),
      loopSectionIdx:
        body.loopSectionIdx === null || body.loopSectionIdx === undefined
          ? null
          : Math.max(0, Math.round(Number(body.loopSectionIdx))),
      leaderName: String(body.leaderName || '队长').slice(0, 24),
      revision: Math.max(1, Math.round(Number(body.revision) || 1)),
      updatedAtMs: nowMs,
    };

    memRooms.set(code, state);

    if (await ensureRoomsTable(context.env)) {
      try {
        await context.env.DB!.prepare(
          `INSERT INTO band_sync_rooms (room_code, state_json, updated_at_ms)
           VALUES (?, ?, ?)
           ON CONFLICT(room_code) DO UPDATE SET
             state_json = excluded.state_json,
             updated_at_ms = excluded.updated_at_ms`
        )
          .bind(code, JSON.stringify(state), nowMs)
          .run();
      } catch {
        /* keep memory fallback */
      }
    }

    return jsonResponse({ ok: true, room: state, serverNowMs: nowMs }, 200, context.request);
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) }, 400, context.request);
  }
};
