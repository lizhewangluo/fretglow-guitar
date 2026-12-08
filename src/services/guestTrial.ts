const GUEST_TRIAL_KEY = 'fretglow_guest_trial_v1';
export const GUEST_AUTH_EVENT = 'fretglow:require-auth';

export interface GuestTrialState {
  songId: string;
  claimedAt: number;
}

export function getGuestTrialState(): GuestTrialState {
  try {
    const raw = localStorage.getItem(GUEST_TRIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestTrialState>;
      return {
        songId: typeof parsed.songId === 'string' ? parsed.songId : '',
        claimedAt: typeof parsed.claimedAt === 'number' ? parsed.claimedAt : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return { songId: '', claimedAt: 0 };
}

/**
 * Allows a guest visitor to freely try 1 full song in Practice / Live Breakdown.
 * Opening a 2nd distinct song requires verified QQ/email registration.
 */
export function claimGuestSongTrial(songId: string): { allowed: boolean; firstSongId: string } {
  const cleanId = (songId || '').trim();
  if (!cleanId) return { allowed: true, firstSongId: '' };
  const state = getGuestTrialState();
  if (!state.songId) {
    try {
      localStorage.setItem(
        GUEST_TRIAL_KEY,
        JSON.stringify({ songId: cleanId, claimedAt: Date.now() })
      );
    } catch {
      /* ignore */
    }
    return { allowed: true, firstSongId: cleanId };
  }
  if (state.songId === cleanId) {
    return { allowed: true, firstSongId: state.songId };
  }
  return { allowed: false, firstSongId: state.songId };
}

/**
 * Triggers the global verified QQ/email registration & login modal from anywhere in the app.
 */
export function requestGuestAuth(reason: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(GUEST_AUTH_EVENT, { detail: { reason } }));
}
