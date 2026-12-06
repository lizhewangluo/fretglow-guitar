import QRCode from 'qrcode';
import { getApiBase, PUBLIC_WEB_BASE } from '../services/apiBase';
import { MATH_GAME_CATALOG } from './catalog';
import type { MathBrandConfig, MathLeadRow, MathProgressState } from './types';

const CONFIG_LS_KEY = 'mathplay_brand_config_v1';
const PROGRESS_LS_KEY = 'mathplay_progress_v1';

export const DEFAULT_BRAND_CONFIG: MathBrandConfig = {
  brandName: '数感游乐场 · MathPlay',
  brandSubtitle: '小学 1–6 年级沉浸式物理交互数学课件',
  logoEmoji: '🚀',
  teacherName: '林老师思维工作室',
  teacherTitle: '10年小学奥数与数感启蒙名师',
  wechatId: 'MathPlay888',
  qrImageDataUrl: '',
  offerTitle: '1–6年级全套30关互动课件 + 1对1数感测评',
  offerPrice: '9.9',
  offerOriginalPrice: '199',
  offerHighlights: [
    '解锁 1–6 年级全部 10 大物理交互引擎 30 道通关挑战',
    '赠送《小学数学 28 个必考母题可视化思维导图》',
    '老师 1 对 1 语音解读孩子测评报告，定制提分路径',
  ],
  ctaText: '扫码加老师微信 · 免费领 6 位体验解锁码',
  freeLevelCount: 2,
  unlockCodes: ['MATH88', 'VIP666', 'PLAY99'],
};

export const DEFAULT_PROGRESS: MathProgressState = {
  studentName: '数学小达人',
  studentGrade: '三年级',
  unlockedAll: false,
  clearedLevels: {},
};

export function loadLocalBrandConfig(): MathBrandConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_LS_KEY);
    if (!raw) return DEFAULT_BRAND_CONFIG;
    return { ...DEFAULT_BRAND_CONFIG, ...(JSON.parse(raw) as Partial<MathBrandConfig>) };
  } catch {
    return DEFAULT_BRAND_CONFIG;
  }
}

export function saveLocalBrandConfig(cfg: MathBrandConfig): void {
  try {
    window.localStorage.setItem(CONFIG_LS_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

export async function fetchCloudBrandConfig(): Promise<MathBrandConfig> {
  try {
    const res = await fetch(`${getApiBase()}/api/math-config`, { cache: 'no-cache' });
    if (!res.ok) return loadLocalBrandConfig();
    const data = (await res.json()) as { ok?: boolean; config?: Partial<MathBrandConfig> };
    if (data.ok && data.config) {
      const merged = { ...DEFAULT_BRAND_CONFIG, ...data.config };
      saveLocalBrandConfig(merged);
      return merged;
    }
  } catch {
    /* offline fallback */
  }
  return loadLocalBrandConfig();
}

export async function verifyUnlockCodeApi(code: string): Promise<{ ok: boolean; error?: string }> {
  const clean = code.trim().toUpperCase();
  if (!clean) return { ok: false, error: '请输入 6 位解锁码' };
  try {
    const res = await fetch(`${getApiBase()}/api/math-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify-code', code: clean }),
    });
    const data = (await res.json()) as { ok?: boolean; unlocked?: boolean; error?: string };
    if (res.ok && data.ok && data.unlocked) return { ok: true };
    return { ok: false, error: data.error || '解锁码不正确，请核对或加老师微信领取' };
  } catch {
    // Offline fallback check against local config
    const local = loadLocalBrandConfig();
    const valid = (local.unlockCodes || ['MATH88', 'VIP666', 'PLAY99']).map((c) => c.toUpperCase());
    if (valid.includes(clean)) return { ok: true };
    return { ok: false, error: '网络波动，请重试或输入体验码 MATH88' };
  }
}

export async function submitParentLeadApi(payload: {
  studentName: string;
  grade: string;
  parentContact: string;
  scoreSummary: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/math-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit-lead', ...payload }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: Boolean(res.ok && data.ok), error: data.error };
  } catch {
    return { ok: false, error: '提交失败，请直接复制老师微信号添加' };
  }
}

export async function fetchAdminMathData(
  passcode: string
): Promise<{ ok: boolean; config?: MathBrandConfig; leads?: MathLeadRow[]; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/math-config?admin=1`, {
      headers: { 'X-Math-Admin': passcode },
    });
    const data = (await res.json()) as {
      ok?: boolean;
      config?: MathBrandConfig;
      leads?: MathLeadRow[];
      error?: string;
    };
    if (!res.ok || !data.ok) return { ok: false, error: data.error || '管理口令错误' };
    return { ok: true, config: data.config, leads: data.leads || [] };
  } catch {
    return { ok: false, error: '无法连接云端管理接口' };
  }
}

export async function saveAdminMathConfig(
  passcode: string,
  config: MathBrandConfig
): Promise<{ ok: boolean; config?: MathBrandConfig; error?: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/math-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Math-Admin': passcode },
      body: JSON.stringify({ action: 'save-config', config }),
    });
    const data = (await res.json()) as { ok?: boolean; config?: MathBrandConfig; error?: string };
    if (res.ok && data.ok && data.config) {
      saveLocalBrandConfig(data.config);
      return { ok: true, config: data.config };
    }
    return { ok: false, error: data.error || '保存失败' };
  } catch {
    return { ok: false, error: '网络错误，保存失败' };
  }
}

export function loadProgress(): MathProgressState {
  try {
    const raw = window.localStorage.getItem(PROGRESS_LS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    return { ...DEFAULT_PROGRESS, ...(JSON.parse(raw) as Partial<MathProgressState>) };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(next: MathProgressState): void {
  try {
    window.localStorage.setItem(PROGRESS_LS_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function countTotalStars(progress: MathProgressState): number {
  return Object.values(progress.clearedLevels).reduce((sum, s) => sum + (Number(s) || 0), 0);
}

/**
 * Generates a crisp 750x1120 WeChat Moments diagnostic achievement poster!
 */
export async function generateDiagnosticPosterDataUrl(
  brand: MathBrandConfig,
  progress: MathProgressState
): Promise<string> {
  const W = 750;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.5, '#1E1B4B');
  grad.addColorStop(1, '#0F172A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Decorative glow blobs
  const glow1 = ctx.createRadialGradient(130, 140, 10, 130, 140, 260);
  glow1.addColorStop(0, 'rgba(56,189,248,0.28)');
  glow1.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(620, 420, 10, 620, 420, 280);
  glow2.addColorStop(0, 'rgba(244,63,94,0.22)');
  glow2.addColorStop(1, 'rgba(244,63,94,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  const rRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Header brand badge
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rRect(44, 46, 360, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 22px -apple-system,"PingFang SC",sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${brand.logoEmoji} ${brand.brandName}`, 68, 78);

  // Main Title
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 44px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText('小学数感思维诊断报告', 44, 166);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 24px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(`学员：${progress.studentName} · ${progress.studentGrade}`, 44, 212);

  // Main White Card
  ctx.fillStyle = '#FFFFFF';
  rRect(40, 248, W - 80, 560, 28);
  ctx.fill();

  const totalStars = countTotalStars(progress);
  const clearedCount = Object.keys(progress.clearedLevels).length;
  const rankLabel =
    totalStars >= 18 ? 'S 级 · 数感小超人' : totalStars >= 9 ? 'A+ 级 · 思维小明星' : 'A 级 · 潜力探索家';

  // Top stats strip inside card
  ctx.fillStyle = '#F8FAFC';
  rRect(68, 276, W - 136, 112, 20);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#EF4444';
  ctx.font = '800 42px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(`${totalStars} ★`, 175, 336);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 18px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText('累计获得数感星', 175, 368);

  ctx.fillStyle = '#0284C7';
  ctx.font = '800 42px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(`${clearedCount} 关`, 375, 336);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 18px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText('亲手通关挑战', 375, 368);

  ctx.fillStyle = '#7C3AED';
  ctx.font = '800 26px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(rankLabel, 575, 332);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 18px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText('当前思维段位', 575, 368);

  // 5 Ability Bars
  const dims: Array<{ name: string; color: string; score: number }> = [
    { name: '数感运算（凑十/分配律/通分）', color: '#F97316', score: 78 },
    { name: '空间几何（剪拼转化/3D折叠）', color: '#0EA5E9', score: 74 },
    { name: '代数思维（天平等式/解方程）', color: '#6366F1', score: 72 },
    { name: '逻辑推理（假设法/数形结合）', color: '#10B981', score: 75 },
    { name: '应用建模（行程/时间调度）', color: '#EC4899', score: 70 },
  ];

  // Boost bars dynamically based on cleared levels!
  Object.entries(progress.clearedLevels).forEach(([k, stars]) => {
    const gameId = k.split(':')[0];
    const meta = MATH_GAME_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    const idx =
      meta.abilityDimension === '数感运算'
        ? 0
        : meta.abilityDimension === '空间几何'
          ? 1
          : meta.abilityDimension === '代数思维'
            ? 2
            : meta.abilityDimension === '逻辑推理'
              ? 3
              : 4;
    dims[idx].score = Math.min(99, dims[idx].score + stars * 4);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 24px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText('五大核心数学思维画像', 72, 434);

  dims.forEach((d, idx) => {
    const y = 472 + idx * 62;
    ctx.fillStyle = '#334155';
    ctx.font = '600 20px -apple-system,"PingFang SC",sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(d.name, 72, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = d.color;
    ctx.font = '800 20px -apple-system,"PingFang SC",sans-serif';
    ctx.fillText(`${d.score} 分`, W - 72, y);

    ctx.fillStyle = '#E2E8F0';
    rRect(72, y + 12, W - 144, 16, 8);
    ctx.fill();
    ctx.fillStyle = d.color;
    rRect(72, y + 12, ((W - 144) * d.score) / 100, 16, 8);
    ctx.fill();
  });

  // Footer Lead-Gen Card with Teacher QR Code
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rRect(40, 834, W - 80, 240, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // QR Image
  let qrSrc = brand.qrImageDataUrl;
  if (!qrSrc) {
    qrSrc = await QRCode.toDataURL(`${PUBLIC_WEB_BASE}/math`, {
      width: 220,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    });
  }
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FFFFFF';
      rRect(68, 864, 180, 180, 16);
      ctx.fill();
      ctx.drawImage(img, 76, 872, 164, 164);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrSrc;
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 26px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(brand.teacherName, 274, 906);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 20px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(brand.teacherTitle, 274, 940);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px -apple-system,"PingFang SC",sans-serif';
  ctx.fillText(brand.ctaText.slice(0, 20), 274, 988);
  if (brand.wechatId) {
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 21px -apple-system,"PingFang SC",sans-serif';
    ctx.fillText(`老师微信：${brand.wechatId}`, 274, 1028);
  }

  return canvas.toDataURL('image/png');
}
