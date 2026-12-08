import React, { useEffect, useState } from 'react';
import { MapPin, CheckCircle2, Copy, Guitar, Phone, MessageCircle } from 'lucide-react';
import QRCode from 'qrcode';
import { useApp } from '../services/appState';
import { submitStoreBooking } from '../services/cloudApi';
import { IosSheetGrabber } from './IosPrimitives';

export const StoreBookingModal: React.FC = () => {
  const { t, storeModalOpen, setStoreModalOpen, storeSettings } = useApp();
  const [service, setService] = useState<'checkup' | 'trial' | 'sizing'>('checkup');
  const [contact, setContact] = useState('');
  const [ageNote, setAgeNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [cloudSaved, setCloudSaved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrPreview, setQrPreview] = useState<string>('');

  useEffect(() => {
    if (!storeModalOpen) return;
    setSubmitted(false);
    setBookingId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStoreModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    if (storeSettings.qr_image_data_url) {
      setQrPreview(storeSettings.qr_image_data_url);
      return () => window.removeEventListener('keydown', onKey);
    }
    void QRCode.toDataURL(storeSettings.qr_target_url || 'https://app.031988.xyz', {
      width: 180,
      margin: 1,
    })
      .then(setQrPreview)
      .catch(() => {});
    return () => window.removeEventListener('keydown', onKey);
  }, [storeModalOpen, storeSettings, setStoreModalOpen]);

  if (!storeModalOpen) return null;

  const serviceLabels = {
    checkup: '免费到店手型体检 & 吉他弦距检测',
    trial: '预约 1 节少儿/成人零基础体验课（民谣/古典/电吉他）',
    sizing: '现场试弹对比 30–41 寸尺码与三琴音色',
  };

  const summaryText = `【指板光 App 预约】${storeSettings.store_region}｜项目：${serviceLabels[service]}｜学员信息：${ageNote || '零基础'}｜联系方式：${contact || '私信沟通'}${bookingId ? `｜单号：${bookingId}` : ''}`;

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = summaryText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() && !ageNote.trim()) {
      window.alert('请至少填写微信号/手机号或学员情况备注，方便冯老师联系您');
      return;
    }
    setSubmitting(true);
    const res = await submitStoreBooking({
      serviceType: service,
      serviceLabel: serviceLabels[service],
      studentNote: ageNote.trim() || '零基础',
      contact: contact.trim() || '私信/到店沟通',
    });
    setSubmitting(false);
    setCloudSaved(res.ok);
    if (res.id) setBookingId(res.id);
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={() => setStoreModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-[24px] sm:rounded-[22px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
      >
        <IosSheetGrabber />
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
              <MapPin className="w-3.5 h-3.5" />
              {storeSettings.store_region}
            </div>
            <h2 className="text-[18px] font-bold text-[var(--text-primary)] mt-0.5">
              {t('免费验琴与线下试听预约', 'Local Setup Check & Trial')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setStoreModalOpen(false)}
            className="text-[15px] font-semibold text-[var(--accent)] active:opacity-50 shrink-0"
          >
            {t('完成', 'Done')}
          </button>
        </div>

        {/* Live Store Info & QR Card */}
        <div className="rounded-[14px] bg-[var(--bg-soft)] p-3.5 flex items-center gap-3">
          {qrPreview && (
            <img
              src={qrPreview}
              alt="佳茵乐器二维码"
              className="w-20 h-20 rounded-[10px] bg-white p-1 shrink-0 object-contain border border-[var(--border-subtle)]"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1 text-[12px] text-[var(--text-secondary)]">
            <p className="leading-snug">{storeSettings.notice_zh}</p>
            {storeSettings.store_address && (
              <div className="font-semibold text-[var(--text-primary)] truncate">
                地址：{storeSettings.store_address}
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-0.5">
              {storeSettings.wechat_id && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34C759]">
                  <MessageCircle className="w-3 h-3" />
                  微信：{storeSettings.wechat_id}
                </span>
              )}
              {storeSettings.phone && (
                <a
                  href={`tel:${storeSettings.phone}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ios-blue)]"
                >
                  <Phone className="w-3 h-3" />
                  {storeSettings.phone}
                </a>
              )}
            </div>
          </div>
        </div>

        {submitted ? (
          <div className="p-4 rounded-[14px] bg-[#34C759]/12 border border-[#34C759]/30 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-[15px] text-[#34C759]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              {cloudSaved
                ? t('预约已直达佳茵乐器老师后台！', 'Saved to Jiayin Teacher Desk!')
                : t('预约凭证已生成！', 'Booking Slip Ready!')}
            </div>
            <p className="text-[12px] text-[var(--text-secondary)] break-all bg-[var(--bg-card)] p-2.5 rounded-[10px] border border-[var(--border-subtle)]">
              {summaryText}
            </p>
            <button
              type="button"
              onClick={() => void copySummary()}
              className="w-full h-10 rounded-[11px] bg-[#34C759] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? t('已复制！可直接发微信给老师', 'Copied!') : t('一键复制预约口令发微信', 'Copy Booking Slip')}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            <div className="space-y-1.5">
              {(Object.keys(serviceLabels) as (keyof typeof serviceLabels)[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setService(k)}
                  className={`w-full text-left p-3 rounded-[12px] text-[13px] font-medium border transition-all flex items-center gap-2 ${
                    service === k
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                      : 'bg-[var(--bg-soft)] border-transparent text-[var(--text-primary)]'
                  }`}
                >
                  <Guitar className="w-4 h-4 shrink-0" />
                  <span>{serviceLabels[k]}</span>
                </button>
              ))}
            </div>

            <input
              value={ageNote}
              onChange={(e) => setAgeNote(e.target.value)}
              placeholder={t('学员年龄/身高或吉他类型（如：8岁，135cm，想看古典）', 'Age / Height / Guitar style')}
              className="w-full h-11 px-3.5 ios-search-field text-[14px]"
            />
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={t('方便联系的手机号或微信号（选填）', 'Phone or WeChat ID (optional)')}
              className="w-full h-11 px-3.5 ios-search-field text-[14px]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-[12px] bg-[var(--accent)] text-white text-[15px] font-semibold active:opacity-80 disabled:opacity-60"
            >
              {submitting ? t('正在提交到门店后台…', 'Submitting...') : t('一键提交到店预约', 'Submit Booking')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
