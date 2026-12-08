import { getApiBase } from './apiBase';
import { getStoredAuthToken } from './unifiedAuth';
import type {
  BoardLesson,
  BoardLessonSummary,
  BoardMode,
  BoardStyle,
  FollowUpPayload,
} from '../types/boardLesson';

function buildAuthJsonHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  const tok = getStoredAuthToken();
  if (tok) h.Authorization = `Bearer ${tok}`;
  return h;
}

export interface ExtractedProblemItem {
  index: number;
  label: string;
  subject: string;
  title: string;
  text: string;
  hasFigure?: boolean;
}

export async function extractProblemsFromPhoto(payload: {
  mode: BoardMode;
  imageBase64: string;
  mimeType?: string;
  hintText?: string;
}): Promise<{ ok: boolean; questions?: ExtractedProblemItem[]; error?: string }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 75_000) : null;
  try {
    const res = await fetch(`${getApiBase()}/api/board-extract`, {
      method: 'POST',
      headers: buildAuthJsonHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
      signal: controller?.signal,
    });
    const text = await res.text();
    const trimmed = text.trim();
    if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
      return { ok: false, error: '当前页面未挂载云端拆题接口' };
    }
    const data = JSON.parse(trimmed) as { ok?: boolean; questions?: ExtractedProblemItem[]; error?: string };
    return {
      ok: Boolean(res.ok && data.ok && Array.isArray(data.questions) && data.questions.length > 0),
      questions: data.questions || [],
      error: data.error,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort ? '整页图片上传/识题超时，请靠近拍摄或分半页再试' : '网络连接失败，请稍后重试',
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function generateBoardLesson(payload: {
  mode: BoardMode;
  promptText?: string;
  imageBase64?: string;
  mimeType?: string;
  preferredStyle?: BoardStyle;
  creatorName?: string;
  simpler?: boolean;
  followUp?: FollowUpPayload;
}): Promise<{
  ok: boolean;
  id?: string;
  shareUrl?: string;
  usedBespokeHtml?: boolean;
  lesson?: BoardLesson;
  error?: string;
}> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 95_000) : null;
  try {
    const res = await fetch(`${getApiBase()}/api/board-lesson`, {
      method: 'POST',
      headers: buildAuthJsonHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
      signal: controller?.signal,
    });
    const text = await res.text();
    const trimmed = text.trim();
    if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
      return { ok: false, error: '当前页面未挂载云端讲题接口，请通过 https://app.031988.xyz 访问' };
    }
    const data = JSON.parse(trimmed) as {
      ok?: boolean;
      id?: string;
      shareUrl?: string;
      usedBespokeHtml?: boolean;
      lesson?: BoardLesson;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok && data.lesson),
      id: data.id,
      shareUrl: data.shareUrl,
      usedBespokeHtml: data.usedBespokeHtml,
      lesson: data.lesson,
      error: data.error,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort ? 'AI 推演耗时较长导致超时，请重试或精简题目图片' : '网络连接失败，请稍后重试',
    };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchSharedBoardLesson(
  id: string
): Promise<{ ok: boolean; lesson?: BoardLesson; shareUrl?: string; error?: string }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 14_000) : null;
  try {
    const res = await fetch(`${getApiBase()}/api/board-lesson?id=${encodeURIComponent(id)}`, {
      signal: controller?.signal,
    });
    const data = (await res.json()) as {
      ok?: boolean;
      lesson?: BoardLesson;
      shareUrl?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok && data.lesson),
      lesson: data.lesson,
      shareUrl: data.shareUrl,
      error: data.error,
    };
  } catch {
    return { ok: false, error: '加载云端微课失败' };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchRecentBoardLessons(): Promise<BoardLessonSummary[]> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 10_000) : null;
  try {
    const res = await fetch(`${getApiBase()}/api/board-lesson?recent=1`, {
      signal: controller?.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { ok?: boolean; items?: BoardLessonSummary[] };
    return data.ok && Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}
