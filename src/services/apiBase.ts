import { Capacitor } from '@capacitor/core';

export const PUBLIC_WEB_BASE = 'https://app.031988.xyz';
export const PRODUCTION_API_BASE = 'https://api.031988.xyz';
const CUSTOM_API_BASE_KEY = 'fretglow_custom_api_base_v1';

export function getCustomApiBase(): string {
  try {
    const raw = (localStorage.getItem(CUSTOM_API_BASE_KEY) || '').trim().replace(/\/+$/, '');
    if (raw && /^https?:\/\/[^/\s]+/i.test(raw)) return raw;
  } catch {
    /* ignore */
  }
  return '';
}

export function setCustomApiBase(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    if (!clean) {
      localStorage.removeItem(CUSTOM_API_BASE_KEY);
      return '';
    }
    if (/^https?:\/\/[^/\s]+/i.test(clean)) {
      localStorage.setItem(CUSTOM_API_BASE_KEY, clean);
      return clean;
    }
  } catch {
    /* ignore */
  }
  return getCustomApiBase();
}

/**
 * Resolves the cloud API base URL:
 * - Honors any user-configured custom domain override in localStorage.
 * - On same-origin API hosts (localhost / api.031988.xyz / *.pages.dev), uses relative paths ('').
 * - On edge-cached static frontends (Tencent EdgeOne app.031988.xyz) and native iOS/Android apps,
 *   routes API calls directly to https://api.031988.xyz (Cloudflare Pages Functions + D1).
 */
export function getApiBase(): string {
  const custom = getCustomApiBase();
  if (custom) return custom;
  const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (envBase) return envBase.replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) return PRODUCTION_API_BASE;
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const h = window.location.hostname.toLowerCase();
    const isSameOriginApiHost =
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.startsWith('192.168.') ||
      h === 'api.031988.xyz' ||
      h.endsWith('.pages.dev');
    if (!isSameOriginApiHost) return PRODUCTION_API_BASE;
  }
  return '';
}

export function describeApiTarget(): string {
  const base = getApiBase();
  if (base) return base;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}（同源）`;
  }
  return PRODUCTION_API_BASE;
}

/**
 * Adaptively compresses mobile camera photos (iPhone 12-48MP) so uploads finish in 2-4s
 * even on slow cross-border mobile links while keeping printed/handwritten text sharp for OCR.
 */
export async function compressPhotoForOcr(
  file: File,
  maxDim = 1080,
  quality = 0.72,
  maxChars = 190_000
): Promise<{ dataUrl: string; mimeType: string; sizeKB: number }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片解码失败'));
      el.src = rawDataUrl;
    });

    const render = (dim: number, q: number): string => {
      const scale = Math.min(1, dim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return rawDataUrl;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', q);
    };

    let jpegUrl = render(maxDim, quality);
    if (jpegUrl.length > maxChars) jpegUrl = render(Math.min(maxDim, 920), 0.62);
    if (jpegUrl.length > maxChars) jpegUrl = render(Math.min(maxDim, 780), 0.54);
    const sizeKB = Math.max(1, Math.round((jpegUrl.length * 0.75) / 1024));
    return { dataUrl: jpegUrl, mimeType: 'image/jpeg', sizeKB };
  } catch {
    const sizeKB = Math.max(1, Math.round((rawDataUrl.length * 0.75) / 1024));
    return { dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg', sizeKB };
  }
}
