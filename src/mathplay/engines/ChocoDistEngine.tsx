import React, { useEffect, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface ChocoLevel {
  rows: number;
  cols: number;
  idealCut: number;
  bossQuiz?: number[];
}

const LEVELS: Record<1 | 2 | 3, ChocoLevel> = {
  1: { rows: 6, cols: 13, idealCut: 10 },
  2: { rows: 7, cols: 14, idealCut: 10 },
  3: { rows: 8, cols: 16, idealCut: 10, bossQuiz: [120, 128, 136] },
};

export const ChocoDistEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const total = cfg.rows * cfg.cols;

  const [cutCol, setCutCol] = useState<number>(Math.floor(cfg.cols / 2));
  const [cutConfirmed, setCutConfirmed] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setCutCol(Math.floor(cfg.cols / 2));
    setCutConfirmed(false);
    setWarnText(null);
    setCleared(false);
  }, [level, cfg.cols]);

  const leftCols = cutCol;
  const rightCols = cfg.cols - cutCol;
  const leftArea = cfg.rows * leftCols;
  const rightArea = cfg.rows * rightCols;
  const isGoldenCut = leftCols === cfg.idealCut;

  const handleSlide = (val: number) => {
    setCutCol(val);
    setCutConfirmed(false);
    setWarnText(null);
    if (val === cfg.idealCut) mathSfx.playSnap();
    else mathSfx.playPop(val - 7);
  };

  const handleConfirmCut = () => {
    if (!isGoldenCut) {
      mathSfx.playWarn();
      setWarnText(`现在切成 ${leftCols} 列和 ${rightCols} 列，口算还不够快！试试把切刀滑到「整十 10 列」的位置！`);
      return;
    }
    mathSfx.playSlice();
    setCutConfirmed(true);
    setWarnText(null);
    if (!cfg.bossQuiz) {
      window.setTimeout(() => {
        setCleared(true);
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `${cfg.rows} × ${cfg.cols} = (${cfg.rows} × 10) + (${cfg.rows} × ${rightCols}) = ${leftArea} + ${rightArea} = ${total}`,
          praiseText: `漂亮！把 ${cfg.cols} 切成整十 10 和 ${rightCols}，两块巧克力心算一加就是 ${total}！`,
          stars: 3,
        });
      }, 550);
    }
  };

  const handleBossPick = (ans: number) => {
    if (cleared) return;
    if (ans === total) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${cfg.rows} × ${cfg.cols} = ${leftArea} + ${rightArea} = ${total}`,
        praiseText: `乘法分配律 Boss 通关！${leftArea} + ${rightArea} = ${total} 一眼秒算！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`再算一次：紫色大块 ${leftArea} + 粉色小块 ${rightArea} = 多少？`);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      {/* Live Synced Distributive Equation */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 text-[17px] sm:text-[22px] font-black">
          <span className="text-white">{cfg.rows} × {cfg.cols}</span>
          <span className="text-slate-400">=</span>
          <span className="px-2 py-0.5 rounded-lg bg-violet-500/25 border border-violet-400/50 text-violet-300">
            {cfg.rows} × {leftCols}
          </span>
          <span className="text-slate-400">+</span>
          <span className="px-2 py-0.5 rounded-lg bg-pink-500/25 border border-pink-400/50 text-pink-300">
            {cfg.rows} × {rightCols}
          </span>
          <span className="text-slate-400">=</span>
          <span className="text-violet-300">{leftArea}</span>
          <span className="text-slate-400">+</span>
          <span className="text-pink-300">{rightArea}</span>
          <span className="text-slate-400">=</span>
          <span className="text-amber-300">{cfg.bossQuiz && !cleared ? '?' : total}</span>
        </div>
        <p className="text-[12px] text-slate-400 mt-1">
          {isGoldenCut
            ? `⚡ 黄金整十切法！左边 ${cfg.rows}×10=${leftArea} 超好算，右边 ${cfg.rows}×${rightCols}=${rightArea}！`
            : `🔪 左右拖动下方切刀，把 ${cfg.cols} 列巧克力切成「最好口算」的两块！`}
        </p>
      </div>

      {/* Interactive Chocolate Grid Visually Splitting Apart */}
      <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3 sm:p-5 overflow-hidden">
        <div className="flex items-center justify-center gap-2 sm:gap-4">
          {/* Row label */}
          <div className="text-[12px] sm:text-[13px] font-extrabold text-amber-300 shrink-0 text-center">
            <div>{cfg.rows}</div>
            <div className="text-[10px] text-slate-400">行</div>
          </div>

          {/* Left Chocolate Chunk */}
          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <div className="text-[12px] font-black text-violet-300">
              {leftCols} 列 → {leftArea} 块
            </div>
            <div
              className={`grid gap-[3px] p-1.5 rounded-xl border-2 transition-all duration-200 ${
                isGoldenCut
                  ? 'bg-violet-500/20 border-amber-400 shadow-[0_0_20px_rgba(139,92,246,0.35)]'
                  : 'bg-violet-500/15 border-violet-400/50'
              }`}
              style={{ gridTemplateColumns: `repeat(${leftCols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: leftArea }).map((_, i) => (
                <div
                  key={i}
                  className="w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-[4px] bg-gradient-to-br from-violet-400 to-purple-700 shadow-inner border border-white/15"
                />
              ))}
            </div>
          </div>

          {/* Glowing Laser Cut Divider */}
          <div className="flex flex-col items-center justify-center self-stretch py-3 shrink-0">
            <Scissors className={`w-4 h-4 ${isGoldenCut ? 'text-amber-300 animate-bounce' : 'text-slate-400'}`} />
            <div
              className={`w-[2px] flex-1 my-1 border-r-2 border-dashed ${
                isGoldenCut ? 'border-amber-300' : 'border-slate-500'
              }`}
            />
          </div>

          {/* Right Chocolate Chunk */}
          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <div className="text-[12px] font-black text-pink-300">
              {rightCols} 列 → {rightArea} 块
            </div>
            <div
              className={`grid gap-[3px] p-1.5 rounded-xl border-2 transition-all duration-200 ${
                isGoldenCut
                  ? 'bg-pink-500/20 border-amber-400 shadow-[0_0_20px_rgba(236,72,153,0.35)]'
                  : 'bg-pink-500/15 border-pink-400/50'
              }`}
              style={{ gridTemplateColumns: `repeat(${rightCols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: rightArea }).map((_, i) => (
                <div
                  key={i}
                  className="w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-[4px] bg-gradient-to-br from-pink-400 to-rose-600 shadow-inner border border-white/15"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cutter Slider + Confirm Button */}
      <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
        <div className="flex items-center gap-3">
          <span className="text-[12.5px] font-bold text-slate-200 shrink-0">🔪 移动切刀：</span>
          <input
            type="range"
            min={1}
            max={cfg.cols - 1}
            step={1}
            value={cutCol}
            onChange={(e) => handleSlide(Number(e.target.value))}
            className="flex-1 accent-amber-400 h-2 cursor-pointer"
          />
          <span className="text-[13px] font-black text-amber-300 shrink-0 min-w-[66px] text-right">
            {leftCols} + {rightCols} 列
          </span>
        </div>

        {!cutConfirmed ? (
          <button
            type="button"
            onClick={handleConfirmCut}
            className={`w-full h-11 rounded-xl font-extrabold text-[14px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
              isGoldenCut
                ? 'bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 shadow-lg'
                : 'bg-slate-700 text-white hover:bg-slate-600'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {isGoldenCut ? `咔嚓切开！验证 ${leftArea} + ${rightArea}` : '就从这里切开验证！'}
          </button>
        ) : cfg.bossQuiz && !cleared ? (
          <div className="space-y-2">
            <div className="text-center text-[13px] font-bold text-amber-300">
              🏆 Boss 算一算：{leftArea} + {rightArea} 一共有多少块巧克力？
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {cfg.bossQuiz.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleBossPick(opt)}
                  className="h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-[17px] active:scale-95"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[13px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
