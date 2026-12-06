import {
  isTeacherAuthorized,
  jsonResponse,
  optionsResponse,
  type CloudDbEnv,
} from '../../server/d1Types';

interface StoreSettingsRow {
  id: string;
  store_name: string;
  store_region: string;
  store_address: string;
  wechat_id: string;
  phone: string;
  qr_target_url: string;
  qr_image_data_url: string;
  notice_zh: string;
  updated_at: string;
}

const DEFAULT_STORE: StoreSettingsRow = {
  id: 'default',
  store_name: '佳茵乐器',
  store_region: '河北省邢台市临城县 · 佳茵乐器',
  store_address: '',
  wechat_id: 'Flining1990',
  phone: '15227661566',
  qr_target_url: 'https://app.031988.xyz',
  qr_image_data_url: '/wechat-qr.webp',
  notice_zh: '临城周边琴友欢迎带琴到店免费检测弦距、纠正手型，或预约民谣 / 古典 / 电吉他体验课。',
  updated_at: '',
};

export const onRequestGet = async (context: { env: CloudDbEnv }): Promise<Response> => {
  try {
    if (!context.env.DB) {
      return jsonResponse({ ok: true, settings: DEFAULT_STORE, source: 'fallback' });
    }
    const row = await context.env.DB.prepare('SELECT * FROM store_settings WHERE id = ?')
      .bind('default')
      .first<StoreSettingsRow>();
    const merged = row
      ? {
          ...DEFAULT_STORE,
          ...row,
          wechat_id: row.wechat_id?.trim() || DEFAULT_STORE.wechat_id,
          phone: row.phone?.trim() || DEFAULT_STORE.phone,
          qr_image_data_url: row.qr_image_data_url?.trim() || DEFAULT_STORE.qr_image_data_url,
        }
      : DEFAULT_STORE;
    return jsonResponse({ ok: true, settings: merged, source: 'd1' });
  } catch (err) {
    console.error(JSON.stringify({ event: 'store_get_err', error: String(err) }));
    return jsonResponse({ ok: true, settings: DEFAULT_STORE, source: 'fallback' });
  }
};

export const onRequestPost = async (context: { request: Request; env: CloudDbEnv }): Promise<Response> => {
  if (!isTeacherAuthorized(context.request, context.env)) {
    return jsonResponse({ ok: false, error: '老师管理口令不正确' }, 401);
  }
  if (!context.env.DB) {
    return jsonResponse({ ok: false, error: 'D1 数据库未绑定' }, 503);
  }

  try {
    const body = (await context.request.json()) as Partial<StoreSettingsRow>;
    const qrImg = (body.qr_image_data_url || '').trim();
    if (qrImg.length > 480_000) {
      return jsonResponse({ ok: false, error: '二维码图片体积过大，请上传更小图片' }, 413);
    }

    const storeName = (body.store_name || '佳茵乐器').trim().slice(0, 60);
    const storeRegion = (body.store_region || '河北省邢台市临城县 · 佳茵乐器').trim().slice(0, 80);
    const storeAddress = (body.store_address || '').trim().slice(0, 140);
    const wechatId = (body.wechat_id || '').trim().slice(0, 60);
    const phone = (body.phone || '').trim().slice(0, 40);
    const qrTargetUrl = (body.qr_target_url || 'https://app.031988.xyz').trim().slice(0, 240);
    const noticeZh = (body.notice_zh || DEFAULT_STORE.notice_zh).trim().slice(0, 240);
    const now = new Date().toISOString();

    await context.env.DB.prepare(
      `INSERT INTO store_settings (
        id, store_name, store_region, store_address, wechat_id, phone, qr_target_url, qr_image_data_url, notice_zh, updated_at
      ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        store_name = excluded.store_name,
        store_region = excluded.store_region,
        store_address = excluded.store_address,
        wechat_id = excluded.wechat_id,
        phone = excluded.phone,
        qr_target_url = excluded.qr_target_url,
        qr_image_data_url = excluded.qr_image_data_url,
        notice_zh = excluded.notice_zh,
        updated_at = excluded.updated_at`
    )
      .bind(storeName, storeRegion, storeAddress, wechatId, phone, qrTargetUrl, qrImg, noticeZh, now)
      .run();

    const updated = await context.env.DB.prepare('SELECT * FROM store_settings WHERE id = ?')
      .bind('default')
      .first<StoreSettingsRow>();

    return jsonResponse({ ok: true, settings: updated });
  } catch (err) {
    console.error(JSON.stringify({ event: 'store_post_err', error: String(err) }));
    return jsonResponse({ ok: false, error: '保存门店设置失败' }, 500);
  }
};

export const onRequestOptions = async (): Promise<Response> => optionsResponse();
