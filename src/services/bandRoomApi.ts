import { getApiBase } from './apiBase';

export interface BandRoomState {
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

const CHANNEL_NAME = 'fretglow_band_sync_v1';
const LOCAL_PREFIX = 'fretglow_band_room_';

export function generateBandRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/** Publish leader state to BOTH local BroadcastChannel/localStorage (0ms) AND cloud `/api/band-room` (cross-device). */
export async function pushBandRoomState(state: BandRoomState): Promise<boolean> {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${state.code}`, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: 'state', state });
      bc.close();
    } catch {
      /* ignore */
    }
  }
  try {
    const res = await fetch(`${getApiBase()}/api/band-room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Pull latest room state from cloud `/api/band-room`, falling back to same-device localStorage when offline. */
export async function pullBandRoomState(code: string): Promise<BandRoomState | null> {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) return null;

  try {
    const res = await fetch(`${getApiBase()}/api/band-room?code=${encodeURIComponent(clean)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { ok?: boolean; found?: boolean; room?: BandRoomState };
      if (data.ok && data.found && data.room) {
        return data.room;
      }
    }
  } catch {
    /* offline / local preview fallback below */
  }

  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${clean}`);
    if (raw) return JSON.parse(raw) as BandRoomState;
  } catch {
    /* ignore */
  }
  return null;
}

/** Subscribe to instant same-device multi-tab Band Room updates (0ms latency). */
export function subscribeBandRoomLocal(
  code: string,
  onState: (state: BandRoomState) => void
): () => void {
  const clean = code.trim().toUpperCase();
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const bc = new BroadcastChannel(CHANNEL_NAME);
  bc.onmessage = (ev: MessageEvent<{ type?: string; state?: BandRoomState }>) => {
    if (ev.data?.type === 'state' && ev.data.state && ev.data.state.code === clean) {
      onState(ev.data.state);
    }
  };
  return () => bc.close();
}
