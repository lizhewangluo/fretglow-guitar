import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useApp } from '../services/appState';
import {
  ROOT_TAB_PATHS,
  canPopNavHistory,
  claimBackAction,
  getActiveBackInterceptor,
  getFallbackBackMeta,
  getPreviousNavEntry,
  getShortRouteLabel,
} from '../utils/navHistory';

type SwipeEdge = 'left' | 'right';

interface ResolvedBackAction {
  label: string;
  run: () => void;
}

interface SwipeIndicatorState {
  edge: SwipeEdge;
  y: number;
  progress: number; // 0 .. 1.25
  ready: boolean;
  label: string;
}

interface ActiveGesture {
  edge: SwipeEdge;
  startX: number;
  startY: number;
  startTime: number;
  locked: boolean;
  readyNotified: boolean;
  action: ResolvedBackAction;
}

const TRIGGER_DISTANCE_PX = 64;
const FLICK_MIN_DISTANCE_PX = 34;
const FLICK_MIN_VELOCITY = 0.45; // px / ms

function isBlockedInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, [role="slider"], [contenteditable="true"], [data-no-swipe-back="true"]'
    )
  );
}

/**
 * Yield to horizontal scroll containers (TAB strip, album cover shelf, fretboard)
 * whenever the container still has scrollable room in the swipe direction.
 */
function canAncestorScrollInDirection(target: EventTarget | null, edge: SwipeEdge): boolean {
  let el: Element | null = target instanceof Element ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const style = window.getComputedStyle(el);
      const ox = style.overflowX;
      if (ox === 'auto' || ox === 'scroll') {
        if (edge === 'left') {
          // Swiping left -> right moves content right (decreases scrollLeft)
          if (el.scrollLeft > 2) return true;
        } else {
          // Swiping right -> left moves content left (increases scrollLeft)
          if (el.scrollLeft + el.clientWidth < el.scrollWidth - 2) return true;
        }
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Universal Left-Edge (swipe right) & Right-Edge (swipe left) Back Gesture:
 * Works identically across iOS IPA (Capacitor WKWebView), iOS Safari PWA (standalone),
 * Mobile Web / WeChat WebView, Android 3-button nav, and iPad/Android tablets.
 * Zero double-back conflict with Android OS gesture nav or Safari native swipe via
 * touchcancel + shared claimBackAction() debounce lock.
 */
export const EdgeSwipeBack: React.FC = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const {
    t,
    coachOpen,
    closeCoach,
    uploadOpen,
    setUploadOpen,
    posterOpen,
    setPosterOpen,
    storeModalOpen,
    setStoreModalOpen,
  } = useApp();

  const [indicator, setIndicator] = useState<SwipeIndicatorState | null>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);
  const stateRef = useRef({
    pathname,
    search,
    t,
    coachOpen,
    uploadOpen,
    posterOpen,
    storeModalOpen,
  });

  useEffect(() => {
    stateRef.current = {
      pathname,
      search,
      t,
      coachOpen,
      uploadOpen,
      posterOpen,
      storeModalOpen,
    };
  }, [pathname, search, t, coachOpen, uploadOpen, posterOpen, storeModalOpen]);

  useEffect(() => {
    const resolveBackAction = (): ResolvedBackAction | null => {
      const st = stateRef.current;

      // 1. Highest priority: active local fullscreen overlay / modal interceptor
      const interceptor = getActiveBackInterceptor();
      if (interceptor) {
        return {
          label: st.t(interceptor.labelZh, interceptor.labelEn),
          run: interceptor.onBack,
        };
      }

      // 2. Global drawers & modals
      if (st.coachOpen) {
        return { label: st.t('关闭陪练', 'Close'), run: closeCoach };
      }
      if (st.uploadOpen) {
        return { label: st.t('关闭导入', 'Close'), run: () => setUploadOpen(false) };
      }
      if (st.posterOpen) {
        return { label: st.t('关闭战报', 'Close'), run: () => setPosterOpen(false) };
      }
      if (st.storeModalOpen) {
        return { label: st.t('关闭预约', 'Close'), run: () => setStoreModalOpen(false) };
      }

      // 3. Universal "从哪里进，返回到哪里" in-app navigation stack
      const prev = getPreviousNavEntry();
      if (
        canPopNavHistory() &&
        prev &&
        (prev.pathname !== st.pathname || prev.search !== st.search)
      ) {
        return {
          label: getShortRouteLabel(prev.pathname, prev.search, st.t),
          run: () => navigate(-1),
        };
      }

      // 4. Direct-landed non-root sub-page fallback
      if (!ROOT_TAB_PATHS.has(st.pathname)) {
        const meta = getFallbackBackMeta(st.pathname, st.t);
        if (meta.backTo) {
          return {
            label: meta.backLabel || st.t('返回', 'Back'),
            run: () => navigate(meta.backTo!),
          };
        }
      }

      // Clean root tab with no open overlay — do not activate gesture
      return null;
    };

    const resetGesture = () => {
      gestureRef.current = null;
      setIndicator(null);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        resetGesture();
        return;
      }
      const touch = e.touches[0];
      const vw = window.innerWidth;
      const edgeZone = vw >= 768 ? 44 : 36;

      let edge: SwipeEdge | null = null;
      if (touch.clientX <= edgeZone) {
        edge = 'left';
      } else if (touch.clientX >= vw - edgeZone) {
        edge = 'right';
      }
      if (!edge) return;

      if (isBlockedInteractiveTarget(e.target)) return;
      if (canAncestorScrollInDirection(e.target, edge)) return;

      const action = resolveBackAction();
      if (!action) return;

      gestureRef.current = {
        edge,
        startX: touch.clientX,
        startY: touch.clientY,
        startTime: performance.now(),
        locked: false,
        readyNotified: false,
        action,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g) return;
      if (e.touches.length !== 1) {
        resetGesture();
        return;
      }

      const touch = e.touches[0];
      const dx = touch.clientX - g.startX;
      const dy = touch.clientY - g.startY;
      const inwardDx = g.edge === 'left' ? dx : -dx;

      if (!g.locked) {
        if (Math.hypot(dx, dy) < 10) return;
        // Cancel immediately on vertical scroll or outward swipe so normal scrolling stays 60fps native
        if (inwardDx <= 4 || Math.abs(dy) > inwardDx * 0.85) {
          resetGesture();
          return;
        }
        g.locked = true;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const clampedDx = Math.max(0, inwardDx);
      const progress = Math.min(1.25, clampedDx / TRIGGER_DISTANCE_PX);
      const ready = clampedDx >= TRIGGER_DISTANCE_PX;

      if (ready && !g.readyNotified) {
        g.readyNotified = true;
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(10);
          }
        } catch {
          /* ignore */
        }
      }

      setIndicator({
        edge: g.edge,
        y: touch.clientY,
        progress,
        ready,
        label: g.action.label,
      });
    };

    const onTouchEnd = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g) return;
      const changed = e.changedTouches[0];
      if (g.locked && changed) {
        const dx = changed.clientX - g.startX;
        const inwardDx = g.edge === 'left' ? dx : -dx;
        const elapsedMs = Math.max(1, performance.now() - g.startTime);
        const velocity = inwardDx / elapsedMs;
        const shouldTrigger =
          inwardDx >= TRIGGER_DISTANCE_PX ||
          (inwardDx >= FLICK_MIN_DISTANCE_PX && velocity >= FLICK_MIN_VELOCITY);

        if (shouldTrigger && claimBackAction()) {
          g.action.run();
        }
      }
      resetGesture();
    };

    const onTouchCancel = () => {
      resetGesture();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [closeCoach, navigate, setPosterOpen, setStoreModalOpen, setUploadOpen]);

  if (!indicator) return null;

  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const clampedY = Math.max(84, Math.min(vh - 104, indicator.y));
  const rubberOffset = Math.round(
    Math.min(1, indicator.progress) * 14 + Math.max(0, indicator.progress - 1) * 16
  );
  const isLeft = indicator.edge === 'left';
  const showLabel = indicator.progress >= 0.34;
  const veilOpacity = Math.min(0.22, indicator.progress * 0.16);

  return (
    <div
      data-testid="edge-swipe-indicator"
      data-edge={indicator.edge}
      data-ready={indicator.ready ? 'true' : 'false'}
      aria-hidden="true"
      className="fixed inset-0 z-[95] pointer-events-none select-none overflow-hidden"
    >
      {/* Subtle Tactile Edge Glow Veil */}
      <div
        className={`absolute top-0 bottom-0 w-16 transition-colors duration-150 ${
          isLeft ? 'left-0' : 'right-0'
        }`}
        style={{
          opacity: veilOpacity,
          background: isLeft
            ? indicator.ready
              ? 'linear-gradient(90deg, rgba(250,45,72,0.42), transparent)'
              : 'linear-gradient(90deg, rgba(0,0,0,0.28), transparent)'
            : indicator.ready
              ? 'linear-gradient(270deg, rgba(250,45,72,0.42), transparent)'
              : 'linear-gradient(270deg, rgba(0,0,0,0.28), transparent)',
        }}
      />

      {/* Apple Music Liquid-Glass Tactile Edge Pill */}
      <div
        className={`am-floating-dock absolute flex items-center gap-2 h-11 shadow-xl transition-[transform,border-color] duration-75 ${
          isLeft
            ? 'left-0 rounded-r-full pl-2 pr-3.5 border-l-0'
            : 'right-0 rounded-l-full pl-3.5 pr-2 border-r-0 flex-row-reverse'
        }`}
        style={{
          top: `${clampedY}px`,
          transform: `translate3d(${isLeft ? rubberOffset - 4 : -(rubberOffset - 4)}px, -50%, 0) scale(${
            indicator.ready ? 1.04 : 0.96 + Math.min(0.04, indicator.progress * 0.04)
          })`,
          borderColor: indicator.ready ? 'rgba(250,45,72,0.45)' : undefined,
        }}
      >
        <span
          className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors duration-150 ${
            indicator.ready
              ? 'bg-[var(--accent)] text-white shadow-sm'
              : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
          }`}
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.5] -ml-0.5" />
        </span>

        {showLabel && (
          <span
            className={`text-[12.5px] font-semibold whitespace-nowrap max-w-[116px] truncate transition-colors duration-150 ${
              indicator.ready ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {indicator.label}
          </span>
        )}
      </div>
    </div>
  );
};
