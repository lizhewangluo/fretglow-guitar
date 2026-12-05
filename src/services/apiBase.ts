import { Capacitor } from '@capacitor/core';

export const PRODUCTION_API_BASE = 'https://fretglow-guitar.pages.dev';

/**
 * Resolves the cloud API base URL:
 * - On Web (Cloudflare Pages), uses same-origin relative paths ('').
 * - On native iOS (.ipa) and Android (.apk), points directly to our deployed Cloudflare Pages backend.
 * - Can be overridden anytime via VITE_API_BASE_URL.
 */
export function getApiBase(): string {
  const envBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (envBase) return envBase.replace(/\/+$/, '');
  if (Capacitor.isNativePlatform()) return PRODUCTION_API_BASE;
  return '';
}

/**
 * Compresses large mobile camera photos (iPhone 12-48MP) down to <=1400px JPEG
 * so Gemini Vision OCR uploads in <1s even on 4G/5G without hitting payload limits.
 */
export async function compressPhotoForOcr(file: File, maxDim = 1400, quality = 0.82): Promise<{ dataUrl: string; mimeType: string }> {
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

    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' };
    ctx.drawImage(img, 0, 0, w, h);
    const jpegUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl: jpegUrl, mimeType: 'image/jpeg' };
  } catch {
    return { dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' };
  }
}
