export interface NavHistoryEntry {
  key: string;
  pathname: string;
  search: string;
}

const MAX_STACK = 40;
let stack: NavHistoryEntry[] = [];
const scrollPositions = new Map<string, number>();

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
