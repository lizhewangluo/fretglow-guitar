import { jsonResponse, optionsResponse, type CloudDbEnv } from '../../server/d1Types';

export interface MathBrandConfigRecord {
  brandName: string;
  brandSubtitle: string;
  logoEmoji: string;
  teacherName: string;
  teacherTitle: string;
  wechatId: string;
  qrImageDataUrl: string;
  offerTitle: string;
  offerPrice: string;
  offerOriginalPrice: string;
  offerHighlights: string[];
  ctaText: string;
  freeLevelCount: number; // default 2 (levels 1 & 2 free, level 3 Boss locked)
  unlockCodes: string[];
  adminPasscode?: string;
  updatedAt?: string;
}

const DEFAULT_MATH_CONFIG: MathBrandConfigRecord = {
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

async function ensureMathTables(db: CloudDbEnv['DB']): Promise<void> {
  if (!db) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS math_brand_config (
        id TEXT PRIMARY KEY,
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS math_leads (
        id TEXT PRIMARY KEY,
        student_name TEXT NOT NULL,
        grade TEXT NOT NULL,
        parent_contact TEXT NOT NULL,
        score_summary TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`
    )
    .run();
}

async function loadConfig(env: CloudDbEnv): Promise<MathBrandConfigRecord> {
  if (!env.DB) return DEFAULT_MATH_CONFIG;
  try {
    await ensureMathTables(env.DB);
    const row = await env.DB.prepare('SELECT config_json, updated_at FROM math_brand_config WHERE id = ?')
      .bind('default')
      .first<{ config_json: string; updated_at: string }>();
    if (!row) return DEFAULT_MATH_CONFIG;
    const parsed = JSON.parse(row.config_json) as Partial<MathBrandConfigRecord>;
    return {
      ...DEFAULT_MATH_CONFIG,
      ...parsed,
      offerHighlights:
        Array.isArray(parsed.offerHighlights) && parsed.offerHighlights.length > 0
          ? parsed.offerHighlights
          : DEFAULT_MATH_CONFIG.offerHighlights,
      unlockCodes:
        Array.isArray(parsed.unlockCodes) && parsed.unlockCodes.length > 0
          ? parsed.unlockCodes
          : DEFAULT_MATH_CONFIG.unlockCodes,
      updatedAt: row.updated_at,
    };
  } catch {
    return DEFAULT_MATH_CONFIG;
  }
}

function isMathAdminValid(request: Request, env: CloudDbEnv, savedConfig: MathBrandConfigRecord): boolean {
  const pass = (request.headers.get('X-Math-Admin') || request.headers.get('X-Teacher-Passcode') || '').trim();
  if (!pass) return false;
  const accepted = new Set<string>([
    'math888',
    'jiayin2026',
    (env.TEACHER_ADMIN_PIN || '').trim(),
    (savedConfig.adminPasscode || '').trim(),
  ]);
  accepted.delete('');
  return accepted.has(pass);
}

function toPublicConfig(cfg: MathBrandConfigRecord) {
  return {
    brandName: cfg.brandName,
    brandSubtitle: cfg.brandSubtitle,
    logoEmoji: cfg.logoEmoji,
    teacherName: cfg.teacherName,
    teacherTitle: cfg.teacherTitle,
    wechatId: cfg.wechatId,
    qrImageDataUrl: cfg.qrImageDataUrl,
    offerTitle: cfg.offerTitle,
    offerPrice: cfg.offerPrice,
    offerOriginalPrice: cfg.offerOriginalPrice,
    offerHighlights: cfg.offerHighlights,
    ctaText: cfg.ctaText,
    freeLevelCount: cfg.freeLevelCount,
    updatedAt: cfg.updatedAt || '',
  };
}

export const onRequestGet = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  const cfg = await loadConfig(context.env);
  const url = new URL(context.request.url);
  if (url.searchParams.get('admin') === '1') {
    if (!isMathAdminValid(context.request, context.env, cfg)) {
      return jsonResponse({ ok: false, error: '管理口令不正确（默认口令：math888）' }, 401);
    }
    let leads: unknown[] = [];
    if (context.env.DB) {
      try {
        const res = await context.env.DB.prepare(
          'SELECT id, student_name, grade, parent_contact, score_summary, created_at FROM math_leads ORDER BY created_at DESC LIMIT 60'
        ).all();
        leads = res.results || [];
      } catch {
        leads = [];
      }
    }
    return jsonResponse({ ok: true, config: cfg, leads });
  }
  return jsonResponse({ ok: true, config: toPublicConfig(cfg) });
};

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  try {
    const body = (await context.request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || 'verify-code');
    const cfg = await loadConfig(context.env);

    if (action === 'verify-code') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!code || code.length < 4) {
        return jsonResponse({ ok: false, error: '请输入完整的解锁码' }, 400);
      }
      const normalized = cfg.unlockCodes.map((c) => c.trim().toUpperCase()).filter(Boolean);
      const matched = normalized.includes(code);
      return jsonResponse({
        ok: matched,
        unlocked: matched,
        error: matched ? undefined : '解锁码无效，请加老师微信获取最新体验解锁码',
      });
    }

    if (action === 'submit-lead') {
      const studentName = String(body.studentName || '小同学').trim().slice(0, 24) || '小同学';
      const grade = String(body.grade || '三年级').trim().slice(0, 16);
      const parentContact = String(body.parentContact || '').trim().slice(0, 48);
      const scoreSummary = String(body.scoreSummary || '体验试玩').trim().slice(0, 120);
      if (!parentContact || parentContact.length < 4) {
        return jsonResponse({ ok: false, error: '请填写家长微信号或手机号，方便老师发送解锁码与报告' }, 400);
      }
      const id = `ml-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      if (context.env.DB) {
        await ensureMathTables(context.env.DB);
        await context.env.DB.prepare(
          'INSERT INTO math_leads (id, student_name, grade, parent_contact, score_summary, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(id, studentName, grade, parentContact, scoreSummary, now)
          .run();
      }
      return jsonResponse({ ok: true, id });
    }

    if (action === 'save-config') {
      if (!isMathAdminValid(context.request, context.env, cfg)) {
        return jsonResponse({ ok: false, error: '管理口令不正确（默认口令：math888）' }, 401);
      }
      const incoming = (body.config || {}) as Partial<MathBrandConfigRecord>;
      const qrImg = String(incoming.qrImageDataUrl ?? cfg.qrImageDataUrl ?? '').trim();
      if (qrImg.length > 480_000) {
        return jsonResponse({ ok: false, error: '二维码图片过大，请上传更小图片' }, 413);
      }
      const nextCodes = Array.isArray(incoming.unlockCodes)
        ? incoming.unlockCodes
            .map((c) => String(c).trim().toUpperCase())
            .filter((c) => c.length >= 4 && c.length <= 20)
            .slice(0, 50)
        : cfg.unlockCodes;

      const nextConfig: MathBrandConfigRecord = {
        brandName: String(incoming.brandName || cfg.brandName).trim().slice(0, 40),
        brandSubtitle: String(incoming.brandSubtitle || cfg.brandSubtitle).trim().slice(0, 80),
        logoEmoji: String(incoming.logoEmoji || cfg.logoEmoji).trim().slice(0, 6),
        teacherName: String(incoming.teacherName || cfg.teacherName).trim().slice(0, 32),
        teacherTitle: String(incoming.teacherTitle || cfg.teacherTitle).trim().slice(0, 48),
        wechatId: String(incoming.wechatId ?? cfg.wechatId).trim().slice(0, 48),
        qrImageDataUrl: qrImg,
        offerTitle: String(incoming.offerTitle || cfg.offerTitle).trim().slice(0, 60),
        offerPrice: String(incoming.offerPrice ?? cfg.offerPrice).trim().slice(0, 12),
        offerOriginalPrice: String(incoming.offerOriginalPrice ?? cfg.offerOriginalPrice).trim().slice(0, 12),
        offerHighlights: Array.isArray(incoming.offerHighlights)
          ? incoming.offerHighlights.map((s) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 4)
          : cfg.offerHighlights,
        ctaText: String(incoming.ctaText || cfg.ctaText).trim().slice(0, 60),
        freeLevelCount: Math.max(0, Math.min(3, Number(incoming.freeLevelCount ?? cfg.freeLevelCount) || 2)),
        unlockCodes: nextCodes.length > 0 ? nextCodes : DEFAULT_MATH_CONFIG.unlockCodes,
        adminPasscode: String(incoming.adminPasscode ?? cfg.adminPasscode ?? '').trim().slice(0, 24),
        updatedAt: new Date().toISOString(),
      };

      if (context.env.DB) {
        await ensureMathTables(context.env.DB);
        await context.env.DB.prepare(
          `INSERT INTO math_brand_config (id, config_json, updated_at) VALUES ('default', ?, ?)
           ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at`
        )
          .bind(JSON.stringify(nextConfig), nextConfig.updatedAt)
          .run();
      }
      return jsonResponse({ ok: true, config: nextConfig });
    }

    return jsonResponse({ ok: false, error: '未知操作类型' }, 400);
  } catch (err) {
    console.error(JSON.stringify({ event: 'math_config_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '请求失败，请稍后重试' }, 500);
  }
};

export const onRequestOptions = async (): Promise<Response> => optionsResponse();
