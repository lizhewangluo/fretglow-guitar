import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, Sparkles } from 'lucide-react';
import type { SongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { IosSegmentedControl, IosSheetGrabber } from './IosPrimitives';
import { FINGER_COLORS, transposeChordName } from '../data/musicTheory';
import { chordToArabicDegree, type ChartNotationMode } from '../utils/musicDegree';
import { resolveSongSectionLyrics } from '../data/songLyrics';
import { useApp } from '../services/appState';
import { registerBackInterceptor } from '../utils/navHistory';

interface ScoreExportModalProps {
  song: SongItem;
  capo: number;
  open: boolean;
  onClose: () => void;
}

/**
 * Luopu-Inspired High-DPI Long PNG & A4 Printable Sheet Music Exporter:
 * Draws complete chord diagrams (V4.5 color-coded) + section-by-section measures (chord/roman/jianpu/TAB)
 * directly on a crisp 1240px canvas for zero-cost offline PNG download or A4 PDF printing.
 */
export const ScoreExportModal: React.FC<ScoreExportModalProps> = ({
  song,
  capo,
  open,
  onClose,
}) => {
  const { t, user, chartNotationMode } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pngUrl, setPngUrl] = useState<string>('');
  const [showWatermark, setShowWatermark] = useState<boolean>(!user.isPro);
  const [includeTab, setIncludeTab] = useState<boolean>(true);
  const [exportMode, setExportMode] = useState<ChartNotationMode>(chartNotationMode);

  const lyricsBySection = useMemo(() => resolveSongSectionLyrics(song), [song]);

  useEffect(() => {
    if (!open) return;
    return registerBackInterceptor({
      labelZh: '关闭导出',
      labelEn: 'Close Export',
      onBack: onClose,
    });
  }, [open, onClose]);

  const uniqueChords = useMemo(() => {
    const set = new Set<string>();
    song.sections.forEach((sec) => sec.measures.forEach((m) => set.add(m.chord)));
    return Array.from(set).map((name) => findChordByName(name));
  }, [song]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1240; // Crisp A4 150-DPI width
    const padX = 72;
    const contentW = W - padX * 2;

    // Pre-calculate dynamic height so every chord & measure fits with generous breathing room
    const chordCols = 6;
    const chordRows = Math.ceil(uniqueChords.length / chordCols);
    const chordBlockH = chordRows * 172 + 52;

    let sectionsH = 0;
    song.sections.forEach((sec) => {
      const mRows = Math.ceil(sec.measures.length / 4);
      sectionsH += 56 + mRows * (includeTab ? 168 : 134) + 28;
    });

    const H = Math.max(1180, 250 + chordBlockH + sectionsH + 120);
    canvas.width = W;
    canvas.height = H;

    // Clean Paper White Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Top Accent Ribbon
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#FF2D55');
    grad.addColorStop(0.55, '#FF6B6B');
    grad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 14);

    // Helper: Rounded Rect
    const rRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    // Header Title & Meta
    ctx.fillStyle = '#111827';
    ctx.font = '900 44px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(song.title, padX, 88);

    ctx.fillStyle = '#525866';
    ctx.font = '600 22px "Microsoft YaHei", sans-serif';
    const metaLine = `${song.artist}   ·   指型调 ${song.key}${capo > 0 ? `（变调夹 ${capo} 品 → 原调 ${transposeChordName(song.key, capo)}）` : ''}   ·   ${song.bpm} BPM   ·   ${song.timeSig}`;
    ctx.fillText(metaLine, padX, 128);

    // Hook & Pattern Pill
    rRect(padX, 148, contentW, 54, 14);
    ctx.fillStyle = '#FFF1F2';
    ctx.fill();
    ctx.fillStyle = '#BE123C';
    ctx.font = '700 20px "Microsoft YaHei", sans-serif';
    ctx.fillText(`💡 和声密码：${song.patternNameZh}`, padX + 18, 182);

    // Section 1: Chord Diagrams Grid (V4.5 Color-Coded)
    let curY = 238;
    ctx.fillStyle = '#111827';
    ctx.font = '800 24px "Microsoft YaHei", sans-serif';
    ctx.fillText(`本曲和弦指法表（共 ${uniqueChords.length} 个 · ①青食指 ②紫中指 ③粉无名指 ④金小指）`, padX, curY);
    curY += 26;

    const cellW = contentW / chordCols;
    uniqueChords.forEach((ch, idx) => {
      const col = idx % chordCols;
      const row = Math.floor(idx / chordCols);
      const bx = padX + col * cellW;
      const by = curY + row * 172;

      rRect(bx + 6, by, cellW - 12, 158, 16);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Chord Name
      ctx.fillStyle = '#111827';
      ctx.font = '900 22px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ch.name, bx + cellW / 2, by + 28);

      // Mini Diagram Grid
      const gx = bx + cellW / 2 - 42;
      const gy = by + 54;
      const sw = 16.8;
      const fh = 20;

      const posFrets = ch.frets.filter((f) => f > 0);
      const maxF = posFrets.length ? Math.max(...posFrets) : 3;
      const minF = posFrets.length ? Math.min(...posFrets) : 1;
      const startF = maxF <= 4 ? 1 : minF;

      if (startF === 1) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(gx - 2, gy - 3, sw * 5 + 4, 4.5);
      } else {
        ctx.fillStyle = '#FF2D55';
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${startF}fr`, gx - 6, gy + 14);
      }

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      for (let r = 0; r <= 4; r++) {
        ctx.beginPath();
        ctx.moveTo(gx, gy + r * fh);
        ctx.lineTo(gx + sw * 5, gy + r * fh);
        ctx.stroke();
      }
      ctx.strokeStyle = '#94A3B8';
      for (let s = 0; s < 6; s++) {
        ctx.beginPath();
        ctx.moveTo(gx + s * sw, gy);
        ctx.lineTo(gx + s * sw, gy + fh * 4);
        ctx.stroke();
      }

      // Open / Mute / Finger Dots
      ch.frets.forEach((f, s) => {
        const sx = gx + s * sw;
        if (f < 0) {
          ctx.fillStyle = '#94A3B8';
          ctx.font = '800 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('×', sx, gy - 7);
        } else if (f === 0) {
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, gy - 11, 4.2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const rowF = f - startF;
          if (rowF >= 0 && rowF < 4) {
            const dy = gy + (rowF + 0.5) * fh;
            const fg = ch.fingers[s] ?? 0;
            ctx.fillStyle = fg > 0 ? FINGER_COLORS[fg]?.hex ?? '#FF2D55' : '#FF2D55';
            ctx.beginPath();
            ctx.arc(sx, dy, 7.2, 0, Math.PI * 2);
            ctx.fill();
            if (fg > 0) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = '800 10px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(String(fg), sx, dy + 3.5);
            }
          }
        }
      });
    });

    curY += chordRows * 172 + 26;

    // Section 2: Measure-by-Measure Sections
    song.sections.forEach((sec) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111827';
      ctx.font = '800 24px "Microsoft YaHei", sans-serif';
      ctx.fillText(sec.nameZh, padX, curY + 26);

      ctx.fillStyle = '#64748B';
      ctx.font = '600 16px "Microsoft YaHei", sans-serif';
      ctx.fillText(sec.summaryZh.slice(0, 62), padX + 340, curY + 25);
      curY += 46;

      const mCols = 4;
      const mW = (contentW - 36) / mCols;
      const mH = includeTab ? 156 : 122;
      const secLyrics = lyricsBySection[sec.id] ?? [];

      sec.measures.forEach((m, mIdx) => {
        const col = mIdx % mCols;
        const row = Math.floor(mIdx / mCols);
        const mx = padX + col * (mW + 12);
        const my = curY + row * (mH + 12);
        const degStr = chordToArabicDegree(m.chord, song.key).degree;
        const mainText = exportMode === 'degree' ? degStr : exportMode === 'dual' ? `${degStr} · ${m.chord}` : m.chord;
        const subBadge = exportMode === 'degree' ? m.chord : degStr;
        const lyricTxt = (secLyrics[mIdx] ?? '').slice(0, 14);

        rRect(mx, my, mW, mH, 14);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 14px monospace';
        ctx.fillText(`m.${m.bar}`, mx + 14, my + 24);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FF2D55';
        ctx.font = '800 14px sans-serif';
        ctx.fillText(subBadge, mx + mW - 14, my + 24);

        ctx.textAlign = 'left';
        ctx.fillStyle = exportMode === 'degree' ? '#FA2D48' : '#0F172A';
        ctx.font = exportMode === 'dual' ? '900 24px "Microsoft YaHei", sans-serif' : '900 30px "Microsoft YaHei", sans-serif';
        ctx.fillText(mainText, mx + 14, my + 58);

        ctx.fillStyle = '#1E293B';
        ctx.font = '700 15px "Microsoft YaHei", sans-serif';
        ctx.fillText(lyricTxt || `简谱: ${m.jianpu}`, mx + 14, my + 86);

        ctx.fillStyle = '#64748B';
        ctx.font = '600 14px monospace';
        ctx.fillText(`简谱: ${m.jianpu}`, mx + 14, my + 110);

        if (includeTab) {
          const cObj = findChordByName(m.chord);
          const tabStr = cObj.frets.map((f) => (f < 0 ? '×' : String(f))).join('-');
          ctx.fillStyle = '#0284C7';
          ctx.font = '700 14px monospace';
          ctx.fillText(`6→1弦: ${tabStr}`, mx + 14, my + 136);
        }
      });

      const mRows = Math.ceil(sec.measures.length / mCols);
      curY += mRows * (mH + 12) + 28;
    });

    // Subtle Diagonal Watermark for Free Preview (Disabled automatically for Pro/Students)
    if (showWatermark) {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.35);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.045)';
      ctx.font = '900 66px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('指板光 FretGlow · 免费练琴版', 0, 0);
      ctx.restore();
    }

    // Footer Seal
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, H - 72);
    ctx.lineTo(W - padX, H - 72);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '700 18px "Microsoft YaHei", sans-serif';
    ctx.fillText('指板光 FretGlow v2.4  |  可视化指板智能吉他练习助手', padX, H - 36);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FF2D55';
    ctx.font = '800 18px "Microsoft YaHei", sans-serif';
    ctx.fillText('佳茵乐器教研出品 · 河北临城', W - padX, H - 36);

    setPngUrl(canvas.toDataURL('image/png'));
  }, [open, song, capo, uniqueChords, showWatermark, includeTab, exportMode, lyricsBySection]);

  if (!open) return null;

  const escapeHtml = (s: string) =>
    s.replace(/[&<>"']/g, (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch)
    );

  const handlePrintA4 = () => {
    if (!pngUrl) return;
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      window.print();
      return;
    }
    const safeTitle = escapeHtml(song.title || '指板光乐谱');
    win.document.write(`<!doctype html><html><head><title>${safeTitle} - 指板光 A4 乐谱</title>
      <style>body{margin:0;padding:12px;text-align:center;background:#fff}img{max-width:100%;height:auto}@media print{@page{size:A4 portrait;margin:8mm}}</style>
      </head><body><img src="${pngUrl}" onload="setTimeout(function(){window.print()},250)"/></body></html>`);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-[24px] sm:rounded-[22px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
      >
        <IosSheetGrabber />
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="text-[15px] font-normal text-[var(--accent)] active:opacity-50"
          >
            {t('关闭', 'Close')}
          </button>
          <h2 className="text-[17px] font-semibold text-[var(--text-primary)]">
            {t('导出高清乐谱', 'Export Sheet')}
          </h2>
          <span className="w-10" />
        </div>

        {/* Export Notation Mode + Options */}
        <IosSegmentedControl
          size="sm"
          value={exportMode}
          onChange={setExportMode}
          options={[
            { value: 'degree', label: t('级数谱导出', 'Degrees') },
            { value: 'chord', label: t('和弦歌词谱', 'Chords + Lyrics') },
            { value: 'dual', label: t('双显导出', 'Dual') },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={includeTab}
              onChange={(e) => setIncludeTab(e.target.checked)}
              className="accent-[#FF2D55]"
            />
            {t('附带 6→1 弦六线品格速查', 'Include 6-String Fret TAB Line')}
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={!showWatermark}
              onChange={(e) => setShowWatermark(!e.target.checked)}
              className="accent-[#FF2D55]"
            />
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            {t('纯净无水印模式（公测限免）', 'Clean Watermark-Free')}
          </label>
        </div>

        <canvas ref={canvasRef} className="hidden" />
        {pngUrl && (
          <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-white max-h-[52vh] overflow-y-auto shadow-inner">
            <img src={pngUrl} alt={song.title} className="w-full h-auto block" />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={pngUrl}
            download={`指板光_${song.title.replace(/\s+/g, '_')}.png`}
            className="py-3 px-4 rounded-full bg-[var(--accent)] text-white text-xs sm:text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            {t('保存高清长图 PNG', 'Save Long PNG')}
          </a>
          <button
            onClick={handlePrintA4}
            className="py-3 px-4 rounded-full bg-[var(--text-primary)] text-[var(--bg-card)] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            {t('A4 打印 / 存 PDF', 'Print A4 / PDF')}
          </button>
        </div>
      </div>
    </div>
  );
};
