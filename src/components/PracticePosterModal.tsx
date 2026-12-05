import React, { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../services/appState';
import { THEORY_LESSONS } from '../data/theoryLessons';
import { IosSheetGrabber } from './IosPrimitives';

/**
 * Generates a gorgeous high-res 900x1200 Daily Practice Honor Card PNG
 * for Parents / Kids WeChat Moments & Class Group Check-Ins!
 */
export const PracticePosterModal: React.FC = () => {
  const { t, posterOpen, setPosterOpen, user, stats } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [studentName, setStudentName] = useState(user.displayName || '吉他小达人');
  const [dataUrl, setDataUrl] = useState<string>('');

  const totalMins = Math.max(
    1,
    Math.round(Object.values(stats.minutesByCategory).reduce((a, b) => a + b, 0))
  );

  useEffect(() => {
    if (!posterOpen || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 900;
    const H = 1200;
    canvas.width = W;
    canvas.height = H;

    // V4.5 Deep Aurora Poster Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0B1020');
    bg.addColorStop(0.55, '#171230');
    bg.addColorStop(1, '#0A1628');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Ambient Radial Glows
    const g1 = ctx.createRadialGradient(180, 180, 10, 180, 180, 360);
    g1.addColorStop(0, 'rgba(255,45,85,0.38)');
    g1.addColorStop(1, 'rgba(255,45,85,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(740, 920, 10, 740, 920, 380);
    g2.addColorStop(0, 'rgba(6,182,212,0.34)');
    g2.addColorStop(1, 'rgba(6,182,212,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Inner Glass Frame
    const rRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    rRect(56, 56, W - 112, H - 112, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();

    // Top Tag
    ctx.fillStyle = '#FBBF24';
    ctx.font = '800 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ 指板光 FretGlow · 今日练琴荣誉战报 ✨', W / 2, 148);

    // Student Name & Date
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 58px "Microsoft YaHei", sans-serif';
    ctx.fillText(studentName || '吉他探索者', W / 2, 245);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 26px "Microsoft YaHei", sans-serif';
    const todayStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    ctx.fillText(`打卡日期：${todayStr} · 连续坚持第 ${stats.streakDays} 天 🔥`, W / 2, 300);

    // 4 Stat Cards
    const cards = [
      { label: '本周练琴次数', val: `${Math.max(1, stats.sessionsThisWeek)} 次`, col: '#FF2D55' },
      { label: '累计专注时长', val: `${totalMins} 分钟`, col: '#06B6D4' },
      { label: '逐弦绿色体检', val: `${stats.checkupsPassed} 次全绿`, col: '#10B981' },
      { label: '掌握互动乐理', val: `${stats.masteredLessons.length} / ${THEORY_LESSONS.length}`, col: '#F59E0B' },
    ];

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 104 + col * 362;
      const cy = 370 + row * 195;
      rRect(cx, cy, 330, 165, 28);
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = c.col;
      ctx.font = '900 52px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.val, cx + 165, cy + 88);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '700 24px "Microsoft YaHei", sans-serif';
      ctx.fillText(c.label, cx + 165, cy + 134);
    });

    // Mantra Box
    rRect(104, 790, W - 208, 175, 28);
    ctx.fillStyle = 'rgba(255,45,85,0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,45,85,0.38)';
    ctx.stroke();

    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 28px "Microsoft YaHei", sans-serif';
    ctx.fillText('今日好音色三字口诀', W / 2, 848);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 40px "Microsoft YaHei", sans-serif';
    ctx.fillText('靠品丝 · 立指尖 · 留虎口', W / 2, 916);

    // Subtle Footer Seal
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px "Microsoft YaHei", sans-serif';
    ctx.fillText('每天 10 分钟科学练琴，让每一根弦清脆发光', W / 2, 1035);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '800 24px "Microsoft YaHei", sans-serif';
    ctx.fillText('指板光 FretGlow  |  河北临城 · 佳茵乐器教研出品', W / 2, 1085);

    setDataUrl(canvas.toDataURL('image/png'));
  }, [posterOpen, studentName, stats, totalMins]);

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

        <a
          href={dataUrl}
          download={`指板光_练琴打卡_${new Date().toISOString().slice(0, 10)}.png`}
          className="w-full py-3 rounded-full bg-[var(--accent)] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          {t('保存高清战报（发家长群 / 朋友圈）', 'Download High-Res Card')}
        </a>
      </div>
    </div>
  );
};
