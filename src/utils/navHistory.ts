export interface NavHistoryEntry {
  key: string;
  pathname: string;
  search: string;
}

export interface BackInterceptor {
  id: symbol;
  labelZh: string;
  labelEn: string;
  onBack: () => void;
}

export const ROOT_TAB_PATHS = new Set(['/', '/training', '/tools', '/auth']);

export const TOOL_TITLES: Record<string, { zh: string; en: string }> = {
  '/tools/checkup': { zh: '吉他声音体检', en: 'Guitar Checkup' },
  '/tools/tuner': { zh: '调音器', en: 'Tuner' },
  '/tools/metronome': { zh: '节拍器', en: 'Metronome' },
  '/tools/transcribe': { zh: '智能扒谱', en: 'Transcriber' },
  '/tools/chords': { zh: '和弦速查', en: 'Chords' },
  '/tools/fretboard': { zh: '查指板音名', en: 'Fretboard' },
  '/tools/caged': { zh: '全指板指型', en: 'CAGED System' },
  '/tools/circle': { zh: '变调夹换调', en: 'Capo & Key' },
  '/tools/theory': { zh: '入门乐理', en: 'Music Theory' },
  '/tools/sizing': { zh: '选琴尺寸', en: 'Guitar Sizing' },
};

const MAX_STACK = 40;
let stack: NavHistoryEntry[] = [];
const scrollPositions = new Map<string, number>();
let backInterceptors: BackInterceptor[] = [];
let lastBackActionAt = 0;

export function syncNavHistory(
  entry: NavHistoryEntry,
  navType: 'POP' | 'PUSH' | 'REPLACE',
  isTabSwitch: boolean
): NavHistoryEntry[] {
  if (isTabSwitch) {
    stack = [entry];
    return [...stack];
  }

  if (stack.length === 0) {
    stack = [entry];
    return [...stack];
  }

  if (navType === 'POP') {
    const idxByKey = stack.findIndex((e) => e.key === entry.key);
    if (idxByKey >= 0) {
      stack = stack.slice(0, idxByKey + 1);
      return [...stack];
    }
    // Fallback match from the end if browser restored an entry whose key wasn't cached
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].pathname === entry.pathname && stack[i].search === entry.search) {
        stack = stack.slice(0, i + 1);
        return [...stack];
      }
    }
    stack = stack.length > 1 ? [...stack.slice(0, -1), entry] : [entry];
    return [...stack];
  }

  if (navType === 'REPLACE') {
    stack = [...stack.slice(0, -1), entry];
    return [...stack];
  }

  // PUSH
  const top = stack[stack.length - 1];
  if (top && top.key === entry.key && top.pathname === entry.pathname && top.search === entry.search) {
    return [...stack];
  }
  stack = [...stack, entry].slice(-MAX_STACK);
  return [...stack];
}

export function getNavHistoryStack(): NavHistoryEntry[] {
  return [...stack];
}

export function canPopNavHistory(): boolean {
  return stack.length >= 2;
}

export function getPreviousNavEntry(): NavHistoryEntry | null {
  return stack.length >= 2 ? stack[stack.length - 2] : null;
}

export function saveScrollPosition(key: string, y: number): void {
  scrollPositions.set(key, Math.max(0, y));
}

export function getSavedScrollPosition(key: string): number | undefined {
  return scrollPositions.get(key);
}

/**
 * Register a temporary LIFO back-gesture / hardware-back interceptor
 * (e.g. Practice Stage Mode, Score Export modal, Chord Detail sheet, Fullscreen Theater).
 */
export function registerBackInterceptor(opts: {
  labelZh: string;
  labelEn: string;
  onBack: () => void;
}): () => void {
  const id = Symbol('back-interceptor');
  backInterceptors = [...backInterceptors, { id, ...opts }];
  return () => {
    backInterceptors = backInterceptors.filter((item) => item.id !== id);
  };
}

export function getActiveBackInterceptor(): BackInterceptor | null {
  return backInterceptors.length > 0 ? backInterceptors[backInterceptors.length - 1] : null;
}

/**
 * Shared debounce guard so Android system edge-back + JS edge-swipe can never double-pop.
 */
export function claimBackAction(cooldownMs = 340): boolean {
  const now = Date.now();
  if (now - lastBackActionAt < cooldownMs) return false;
  lastBackActionAt = now;
  return true;
}

export function getShortRouteLabel(
  p: string,
  s = '',
  t: (zh: string, en: string) => string = (zh) => zh
): string {
  if (p === '/') return t('曲谱库', 'Library');
  if (p === '/training') {
    if (s.includes('drill=') || s.includes('tab=drills')) return t('专项练习', 'Drills');
    if (s.includes('lesson=')) return t('当前关卡', 'Lesson');
    return t('学琴', 'Learn');
  }
  if (p === '/curriculum' || p.startsWith('/curriculum/')) return t('系统教程', 'Curriculum');
  if (p === '/tools') return t('工具箱', 'Tools');
  if (p === '/auth') return t('我的', 'Account');
  if (p === '/courses') return t('选课中心', 'Courses');
  if (p === '/rewards') return t('积分收益', 'Rewards');
  if (p === '/download') return t('下载页', 'Download');
  if (p === '/studio' || p.startsWith('/lesson/')) return t('AI 讲题', 'AI Studio');
  if (p.startsWith('/practice/')) return t('动态跟弹', 'Play Along');
  if (p.endsWith('/live')) return t('现场解析', 'Live Guide');
  if (p.startsWith('/score/')) return t('曲谱详情', 'Chart');
  if (TOOL_TITLES[p]) return t(TOOL_TITLES[p].zh, TOOL_TITLES[p].en);
  return t('返回', 'Back');
}

export function getFallbackBackMeta(
  path: string,
  t: (zh: string, en: string) => string = (zh) => zh
): { title: string; backLabel?: string; backTo?: string } {
  if (path === '/') return { title: t('曲谱库', 'Library') };
  if (path === '/training') return { title: t('从零学琴', 'Learn Guitar') };
  if (path === '/curriculum' || path.startsWith('/curriculum/')) {
    return { title: t('佳茵系统教程', 'Curriculum'), backLabel: t('学琴', 'Learn'), backTo: '/training' };
  }
  if (path === '/tools') return { title: t('工具箱', 'Tools') };
  if (path === '/auth') return { title: t('我的', 'Account') };
  if (path === '/teacher') {
    return { title: t('老师教研后台', 'Teacher Console'), backLabel: t('我的', 'Account'), backTo: '/auth' };
  }
  if (path === '/download') {
    return { title: t('下载指板光 App', 'Download App'), backLabel: t('首页', 'Home'), backTo: '/' };
  }
  if (path === '/courses' || path === '/rewards') {
    return {
      title: path === '/rewards' ? t('推荐抽成与积分', 'Referral Rewards') : t('佳茵选课中心', 'Courses & Rewards'),
      backLabel: t('我的', 'Account'),
      backTo: '/auth',
    };
  }
  if (path === '/studio' || path.startsWith('/lesson/')) {
    return { title: t('AI 名师白板讲题', 'AI Step Tutor'), backLabel: t('首页', 'Home'), backTo: '/' };
  }
  if (path.startsWith('/practice/')) {
    const songId = path.replace('/practice/', '');
    return { title: t('动态跟弹', 'Play Along'), backLabel: t('曲谱', 'Score'), backTo: `/score/${songId}` };
  }
  if (path.endsWith('/live')) {
    const songId = path.replace('/score/', '').replace('/live', '');
    return { title: t('现场解析', 'Live Guide'), backLabel: t('曲谱', 'Score'), backTo: `/score/${songId}` };
  }
  if (path.startsWith('/score/')) {
    return { title: t('曲谱详情', 'Chart'), backLabel: t('曲谱库', 'Library'), backTo: '/' };
  }
  if (TOOL_TITLES[path]) {
    return {
      title: t(TOOL_TITLES[path].zh, TOOL_TITLES[path].en),
      backLabel: t('工具箱', 'Tools'),
      backTo: '/tools',
    };
  }
  return { title: t('指板光', 'FretGlow'), backLabel: t('返回', 'Back'), backTo: '/' };
}
