import React, { useState } from 'react';
import { MapPin, CheckCircle2, Copy, Guitar } from 'lucide-react';
import { useApp } from '../services/appState';
import { IosSheetGrabber } from './IosPrimitives';

export const StoreBookingModal: React.FC = () => {
  const { t, storeModalOpen, setStoreModalOpen } = useApp();
  const [service, setService] = useState<'checkup' | 'trial' | 'sizing'>('checkup');
  const [contact, setContact] = useState('');
  const [ageNote, setAgeNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!storeModalOpen) return null;

  const serviceLabels = {
    checkup: '免费到店手型体检 & 吉他弦距检测',
    trial: '预约 1 节少儿/成人零基础体验课（民谣/古典/电吉他）',
    sizing: '现场试弹对比 30–41 寸尺码与三琴音色',
  };

  const summaryText = `【指板光 App 预约】河北临城·佳茵乐器｜项目：${serviceLabels[service]}｜学员信息：${ageNote || '零基础'}｜联系方式：${contact || '私信沟通'}`;

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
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
              河北省邢台市临城县 · 佳茵乐器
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

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {t(
            '《指板光》面向全国吉他爱好者永久免费开放核心功能。如果你正好在河北邢台临城周边，欢迎带琴到佳茵乐器免费检测弦距、纠正手型，或预约民谣 / 古典 / 电吉他体验课。',
            'FretGlow core tools are free nationwide. Local to Lincheng, Hebei? Visit Jiayin Music for a free guitar setup check or trial lesson.'
          )}
        </p>

        {submitted ? (
          <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 space-y-3">
            <div className="flex items-center gap-2 font-extrabold text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5" />
              {t('预约凭证已生成！', 'Booking Slip Ready!')}
            </div>
            <p className="text-xs text-[var(--text-secondary)] break-all bg-[var(--bg-card)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
              {summaryText}
            </p>
            <button
              onClick={() => void copySummary()}
              className="w-full py-2.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? t('已复制！粘贴发给佳茵乐器微信/抖音即可', 'Copied!') : t('一键复制预约口令发给门店', 'Copy Booking Slip')}
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              {(Object.keys(serviceLabels) as (keyof typeof serviceLabels)[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setService(k)}
                  className={`w-full text-left p-3 rounded-2xl text-xs font-bold border transition-all flex items-center gap-2 ${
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-soft)] text-xs font-semibold text-[var(--text-primary)]"
            />
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={t('方便联系的手机号或微信号（选填）', 'Phone or WeChat ID (optional)')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-soft)] text-xs font-semibold text-[var(--text-primary)]"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md"
            >
              {t('生成到店预约凭证', 'Generate Local Booking Slip')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
