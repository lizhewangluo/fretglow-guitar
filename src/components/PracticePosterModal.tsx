import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import QRCode from 'qrcode';
import { useApp } from '../services/appState';
import { THEORY_LESSONS } from '../data/theoryLessons';
import { IosSheetGrabber } from './IosPrimitives';

/**
 * Generates a high-res 900x1260 Daily Practice Honor Card PNG
 * with a REAL scannable QR code (Teacher-uploaded Store WeChat QR or FretGlow Live URL)
 * for Parents / Kids WeChat Moments & Class Group Check-Ins!
 */
export const PracticePosterModal: React.FC = () => {
  const { t, posterOpen, setPosterOpen, user, stats, storeSettings } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [studentName, setStudentName] = useState(user.displayName || '吉他小达人');
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (posterOpen && user.displayName) {
      setStudentName(user.displayName);
    }
  }, [posterOpen, user.displayName]);

  const totalMins = Math.round(Object.values(stats.minutesByCategory).reduce((a, b) => a + b, 0));

  useEffect(() => {
    if (!posterOpen || !canvasRef.current) return;
    let cancelled = false;

    const renderPoster = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 900;
      const H = 1280;
      canvas.width = W;
      canvas.height = H;

      // V4.5 Deep Aurora Poster Background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#090D1A');
      bg.addColorStop(0.5, '#19112A');
      bg.addColorStop(1, '#081324');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const g1 = ctx.createRadialGradient(180, 180, 10, 180, 180, 380);
      g1.addColorStop(0, 'rgba(250,45,72,0.38)');
      g1.addColorStop(1, 'rgba(250,45,72,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(740, 920, 10, 740, 920, 380);
      g2.addColorStop(0, 'rgba(6,182,212,0.30)');
      g2.addColorStop(1, 'rgba(6,182,212,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      const rRect = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };

      // Main Frosted Outer Frame
      rRect(48, 48, W - 96, H - 96, 44);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.stroke();

      // Top Badge
      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('指板光 FretGlow · 今日练琴荣誉战报', W / 2, 128);

      // Student Name & Date
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 56px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(studentName || '吉他探索者', W / 2, 218);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const todayStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
      ctx.fillText(`打卡日期：${todayStr} · 连续坚持第 ${stats.streakDays} 天`, W / 2, 268);

      // 4 Stat Cards (real measured stats, never fabricated)
      const cards = [
        { label: '本周练琴次数', val: `${stats.sessionsThisWeek} 次`, col: '#FA2D48' },
        { label: '累计专注时长', val: `${totalMins} 分钟`, col: '#30B0C7' },
        { label: '逐弦绿色体检', val: `${stats.checkupsPassed} 次全绿`, col: '#34C759' },
        { label: '掌握互动乐理', val: `${stats.masteredLessons.length} / ${THEORY_LESSONS.length}`, col: '#FF9500' },
      ];

      cards.forEach((c, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = 96 + col * 368;
        const cy = 326 + row * 184;
        rRect(cx, cy, 340, 156, 26);
        ctx.fillStyle = 'rgba(15,23,42,0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = c.col;
        ctx.font = '800 48px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.val, cx + 170, cy + 80);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '600 22px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillText(c.label, cx + 170, cy + 124);
      });

      // Mantra Box
      rRect(96, 718, W - 192, 154, 26);
      ctx.fillStyle = 'rgba(250,45,72,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(250,45,72,0.38)';
      ctx.stroke();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('好音色三字口诀', W / 2, 772);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('靠品丝 · 立指尖 · 留虎口', W / 2, 834);

      // Bottom Scannable QR & Jiayin Store Footer Card
      rRect(96, 916, W - 192, 264, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.fill();

      // Draw Real Scannable QR Code (Custom Teacher WeChat QR or Live App URL QR)
      const qrSize = 196;
      const qrX = 132;
      const qrY = 950;
      try {
        if (storeSettings.qr_image_data_url) {
          const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = storeSettings.qr_image_data_url;
          });
          ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
        } else {
          const qrCanvas = document.createElement('canvas');
          await QRCode.toCanvas(qrCanvas, storeSettings.qr_target_url || 'https://app.031988.xyz', {
            width: qrSize,
            margin: 1,
            color: { dark: '#111827', light: '#FFFFFF' },
          });
          ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
        }
      } catch {
        /* fallback if qr fails */
      }

      // Store Info Right Column
      ctx.textAlign = 'left';
      const tx = qrX + qrSize + 32;
      ctx.fillStyle = '#111827';
      ctx.font = '800 30px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(storeSettings.store_region || '河北省邢台市临城县 · 佳茵乐器', tx, 994);

      ctx.fillStyle = '#FA2D48';
      ctx.font = '700 22px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(
        storeSettings.qr_image_data_url
          ? '长按识别二维码 · 预约免费验琴与试听'
          : '长按扫码 · 免费体验《指板光》练琴神器',
        tx,
        1040
      );

      ctx.fillStyle = '#475569';
      ctx.font = '600 20px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      let lineY = 1084;
      if (storeSettings.store_address) {
        ctx.fillText(`门店：${storeSettings.store_address.slice(0, 22)}`, tx, lineY);
        lineY += 34;
      }
      if (storeSettings.wechat_id || storeSettings.phone) {
        const contactLine = [
          storeSettings.wechat_id ? `微信 ${storeSettings.wechat_id}` : '',
          storeSettings.phone ? `电话 ${storeSettings.phone}` : '',
        ]
          .filter(Boolean)
          .join('  ');
        ctx.fillText(contactLine.slice(0, 28), tx, lineY);
        lineY += 34;
      }
      ctx.fillStyle = '#64748B';
      ctx.font = '500 18px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('每天 10 分钟科学练琴，让每根弦清脆发光', tx, Math.min(1152, lineY + 6));

      if (!cancelled) {
        setDataUrl(canvas.toDataURL('image/png'));
      }
    };

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [posterOpen, studentName, stats, totalMins, storeSettings]);

  if (!posterOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={() => setPosterOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-[24px] sm:rounded-[22px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
      >
        <IosSheetGrabber />
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPosterOpen(false)}
            className="text-[15px] font-normal text-[var(--accent)] active:opacity-50"
          >
            {t('完成', 'Done')}
          </button>
          <h2 className="text-[17px] font-semibold text-[var(--text-primary)]">
            {t('练琴荣誉战报', 'Honor Card')}
          </h2>
          <span className="w-10" />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-[var(--text-secondary)] shrink-0">{t('署名', 'Name')}:</span>
          <input
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder={t('输入孩子或自己的昵称', 'Your name')}
            className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-soft)] font-bold text-[var(--text-primary)]"
          />
        </div>

        <canvas ref={canvasRef} className="hidden" />
        {dataUrl && (
          <img
            src={dataUrl}
            alt="今日练琴战报预览"
            className="w-full rounded-2xl shadow-lg border border-[var(--border-subtle)]"
          />
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={async () => {
              if (!dataUrl) return;
              const fileName = `指板光_练琴打卡_${new Date().toISOString().slice(0, 10)}.png`;
              try {
                if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
                  const res = await fetch(dataUrl);
                  const blob = await res.blob();
                  const file = new File([blob], fileName, { type: 'image/png' });
                  if (navigator.canShare({ files: [file] })) {
                    await navigator.share({ title: '指板光练琴荣誉战报', files: [file] });
                    return;
                  }
                }
              } catch {
                /* fallback to anchor download */
              }
              const a = document.createElement('a');
              a.href = dataUrl;
              a.download = fileName;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }}
            className="w-full py-3 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-2 active:opacity-80"
          >
            <Download className="w-4 h-4" />
            {t('保存或分享高清战报（发家长群 / 朋友圈）', 'Save or Share High-Res Card')}
          </button>
          <p className="text-[11px] text-center text-[var(--text-muted)]">
            微信 / 苹果手机如未自动弹出下载，长按上方图片即可直接存相册
          </p>
        </div>
      </div>
    </div>
  );
};
