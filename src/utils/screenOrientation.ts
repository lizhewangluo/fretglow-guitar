import { useEffect, useState } from 'react';

export interface ViewportOrientationState {
  width: number;
  height: number;
  isLandscape: boolean;
  /** Phone rotated horizontally: wide viewport with short vertical height (<= 500px) */
  isCompactLandscape: boolean;
  /** Tablet or desktop display (iPad / Android tablet in portrait or landscape) */
  isTablet: boolean;
}

function readViewport(): ViewportOrientationState {
  if (typeof window === 'undefined') {
    return {
      width: 390,
      height: 844,
      isLandscape: false,
      isCompactLandscape: false,
      isTablet: false,
    };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height <= 500;
  const isTablet = Math.min(width, height) >= 600 || (width >= 820 && height >= 560);
  return { width, height, isLandscape, isCompactLandscape, isTablet };
}

/**
 * Tracks viewport orientation & tablet form-factor across rotation, iPad Split View,
 * Android multi-window, and desktop resizes.
 */
export function useViewportOrientation(): ViewportOrientationState {
  const [state, setState] = useState<ViewportOrientationState>(readViewport);

  useEffect(() => {
    const update = () => setState(readViewport());
    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('orientationchange', update, { passive: true });
    const mq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(orientation: landscape)') : null;
    if (mq) {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', update);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(update);
      }
    }
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') {
          mq.removeEventListener('change', update);
        } else if (typeof mq.removeListener === 'function') {
          mq.removeListener(update);
        }
      }
    };
  }, []);

  return state;
}

interface OrientationLockLike {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
}

/**
 * Best-effort landscape request for Android/PWA/Fullscreen WebViews.
 * On iOS Safari/WKWebView (where programmatic orientation lock is restricted by Apple),
 * returns 'manual-rotate' so the UI can guide the user to rotate their device.
 */
export async function tryRequestLandscape(): Promise<'locked' | 'already-landscape' | 'manual-rotate'> {
  if (typeof window === 'undefined') return 'manual-rotate';
  if (window.innerWidth > window.innerHeight) return 'already-landscape';

  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
      await docEl.requestFullscreen().catch(() => {});
    }
  } catch {
    // Fullscreen is optional; continue to orientation lock attempt
  }

  try {
    const ori = (window.screen?.orientation ?? null) as OrientationLockLike | null;
    if (ori && typeof ori.lock === 'function') {
      await ori.lock('landscape');
      return 'locked';
    }
  } catch {
    // iOS / desktop browsers disallow JS orientation lock
  }
  return 'manual-rotate';
}

export function tryUnlockOrientation(): void {
  if (typeof window === 'undefined') return;
  try {
    const ori = (window.screen?.orientation ?? null) as OrientationLockLike | null;
    if (ori && typeof ori.unlock === 'function') {
      ori.unlock();
    }
  } catch {
    // Ignore unsupported browsers
  }
  try {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      void document.exitFullscreen().catch(() => {});
    }
  } catch {
    // Ignore
  }
}
