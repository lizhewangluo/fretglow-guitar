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

/**
 * Zero-dependency pure-Canvas homework document scanner enhancement:
 * Estimates uneven desk-lamp shadows with a smooth downscaled background pass,
 * divides illumination per pixel, and stretches ink/paper contrast while preserving colored pen marks.
 */
export async function prepareHomeworkPhotoPair(
  file: File,
  maxDim = 1080,
  quality = 0.74,
  maxChars = 190_000
): Promise<{
  rawDataUrl: string;
  rawSizeKB: number;
  enhancedDataUrl: string;
  enhancedSizeKB: number;
  mimeType: string;
}> {
  const rawRes = await compressPhotoForOcr(file, maxDim, quality, maxChars);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('图片解码失败'));
      el.src = rawRes.dataUrl;
    });

    const encodeEnhanced = (dim: number, q: number): string => {
      const scale = Math.min(1, dim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = w;
      srcCanvas.height = h;
      const srcCtx = srcCanvas.getContext('2d');
      if (!srcCtx) return rawRes.dataUrl;
      srcCtx.fillStyle = '#FFFFFF';
      srcCtx.fillRect(0, 0, w, h);
      srcCtx.drawImage(img, 0, 0, w, h);

      // Estimate paper illumination field via 20x20 downsample + 3x3 local-max dilation
      // (mimics morphological close so dark ink strokes never pull down paper brightness estimate)
      const bgDim = 20;
      const bgSmall = document.createElement('canvas');
      bgSmall.width = bgDim;
      bgSmall.height = bgDim;
      const bgSmallCtx = bgSmall.getContext('2d');
      const bgFull = document.createElement('canvas');
      bgFull.width = w;
      bgFull.height = h;
      const bgFullCtx = bgFull.getContext('2d');
      if (!bgSmallCtx || !bgFullCtx) return rawRes.dataUrl;

      bgSmallCtx.imageSmoothingEnabled = true;
      bgSmallCtx.drawImage(srcCanvas, 0, 0, bgDim, bgDim);
      const smallImg = bgSmallCtx.getImageData(0, 0, bgDim, bgDim);
      const sd = smallImg.data;
      const dilated = new Uint8ClampedArray(sd.length);
      for (let y = 0; y < bgDim; y++) {
        for (let x = 0; x < bgDim; x++) {
          let maxR = 0;
          let maxG = 0;
          let maxB = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = Math.max(0, Math.min(bgDim - 1, y + dy));
            for (let dx = -1; dx <= 1; dx++) {
              const nx = Math.max(0, Math.min(bgDim - 1, x + dx));
              const idx = (ny * bgDim + nx) * 4;
              if (sd[idx] > maxR) maxR = sd[idx];
              if (sd[idx + 1] > maxG) maxG = sd[idx + 1];
              if (sd[idx + 2] > maxB) maxB = sd[idx + 2];
            }
          }
          const outIdx = (y * bgDim + x) * 4;
          dilated[outIdx] = maxR;
          dilated[outIdx + 1] = maxG;
          dilated[outIdx + 2] = maxB;
          dilated[outIdx + 3] = 255;
        }
      }
      smallImg.data.set(dilated);
      bgSmallCtx.putImageData(smallImg, 0, 0);

      bgFullCtx.imageSmoothingEnabled = true;
      bgFullCtx.imageSmoothingQuality = 'high';
      bgFullCtx.drawImage(bgSmall, 0, 0, w, h);

      const srcImg = srcCtx.getImageData(0, 0, w, h);
      const bgImg = bgFullCtx.getImageData(0, 0, w, h);
      const s = srcImg.data;
      const b = bgImg.data;

      for (let i = 0; i < s.length; i += 4) {
        const r = s[i];
        const g = s[i + 1];
        const bl = s[i + 2];
        const br = Math.max(40, b[i]);
        const bg = Math.max(40, b[i + 1]);
        const bb = Math.max(40, b[i + 2]);

        const lum = 0.299 * r + 0.587 * g + 0.114 * bl;
        const bgLum = Math.max(42, 0.299 * br + 0.587 * bg + 0.114 * bb);
        const norm = Math.min(255, (lum / bgLum) * 252);
        const sat = Math.max(r, g, bl) - Math.min(r, g, bl);

        if (sat > 28 && norm < 232) {
          // Keep colored teacher marks / geometry highlight strokes vivid
          s[i] = Math.max(0, Math.min(255, Math.round((r / br) * 244)));
          s[i + 1] = Math.max(0, Math.min(255, Math.round((g / bg) * 244)));
          s[i + 2] = Math.max(0, Math.min(255, Math.round((bl / bb) * 244)));
        } else if (norm >= 238) {
          s[i] = 255;
          s[i + 1] = 255;
          s[i + 2] = 255;
        } else {
          // Gentle gamma darkening keeps thin/faint pencil strokes crisp black while removing shadows
          const ratio = Math.max(0, Math.min(1, norm / 238));
          const darkened = Math.max(0, Math.min(255, Math.round(Math.pow(ratio, 1.85) * 255)));
          s[i] = darkened;
          s[i + 1] = darkened;
          s[i + 2] = darkened;
        }
      }

      srcCtx.putImageData(srcImg, 0, 0);
      return srcCanvas.toDataURL('image/jpeg', q);
    };

    let enhancedUrl = encodeEnhanced(maxDim, quality);
    if (enhancedUrl.length > maxChars) enhancedUrl = encodeEnhanced(Math.min(maxDim, 920), 0.64);
    if (enhancedUrl.length > maxChars) enhancedUrl = encodeEnhanced(Math.min(maxDim, 780), 0.56);
    const enhancedSizeKB = Math.max(1, Math.round((enhancedUrl.length * 0.75) / 1024));

    return {
      rawDataUrl: rawRes.dataUrl,
      rawSizeKB: rawRes.sizeKB,
      enhancedDataUrl: enhancedUrl,
      enhancedSizeKB,
      mimeType: 'image/jpeg',
    };
  } catch {
    return {
      rawDataUrl: rawRes.dataUrl,
      rawSizeKB: rawRes.sizeKB,
      enhancedDataUrl: rawRes.dataUrl,
      enhancedSizeKB: rawRes.sizeKB,
      mimeType: rawRes.mimeType,
    };
  }
}
