import React, { useEffect, useState } from 'react';
import { Sparkles, RotateCcw, ArrowLeftRight } from 'lucide-react';
import { mathSfx } from '../soundFx';
import type { GameEngineProps } from '../types';

interface TenLevel {
  a: number;
  b: number;
  guided: boolean;
  bossQuiz?: number[];
}

const LEVELS: Record<1 | 2 | 3, TenLevel> = {
  1: { a: 8, b: 5, guided: true },
  2: { a: 7, b: 6, guided: false },
  3: { a: 8, b: 7, guided: false, bossQuiz: [14, 15, 16] },
};

export const TenBlocksEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const cfg = LEVELS[level];
  const needToTen = 10 - cfg.a;
  const targetSum = cfg.a + cfg.b;

  const [splitTake, setSplitTake] = useState<number>(0); // how many cubes split off from B
  const [merged, setMerged] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setSplitTake(0);
    setMerged(false);
    setWarnText(null);
    setSelectedAnswer(null);
    setCleared(false);
  }, [level]);

  const remainRight = cfg.b - splitTake;
  const tankCount = merged ? cfg.a + splitTake : cfg.a;
  const isTenFull = merged && tankCount === 10;

  const handleCutAt = (takeCount: number) => {
    if (merged) return;
    setWarnText(null);
    setSplitTake(takeCount);
    mathSfx.playSlice();
  };

  const handleMergeIntoTen = () => {
    if (splitTake <= 0) {
      mathSfx.playWarn();
      setWarnText(`先点右边的蓝色积木，把 ${cfg.b} 掰出 ${needToTen} 块来！`);
      return;
    }
    if (cfg.a + splitTake !== 10) {
      mathSfx.playWarn();
      setWarnText(
        cfg.a + splitTake < 10
          ? `现在 ${cfg.a} + ${splitTake} = ${cfg.a + splitTake}，能量槽还没满 10 哦，再多掰一点！`
          : `哎呀 ${cfg.a} + ${splitTake} = ${cfg.a + splitTake}，超过 10 溢出来啦！少掰一点试试！`
      );
      return;
    }
    setWarnText(null);
    setMerged(true);
    mathSfx.playSnap();

    if (!cfg.bossQuiz) {
      window.setTimeout(() => {
        setCleared(true);
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `${cfg.a} + ${cfg.b} = (${cfg.a} + ${needToTen}) + ${cfg.b - needToTen} = 10 + ${cfg.b - needToTen} = ${targetSum}`,
          praiseText: `太棒了！把 ${cfg.b} 掰成 ${needToTen} 和 ${cfg.b - needToTen}，凑成发光 10 能量棒一秒出答案！`,
          stars: 3,
        });
      }, 650);
    }
  };

  const handlePickBossAnswer = (ans: number) => {
    if (cleared) return;
    setSelectedAnswer(ans);
    if (ans === targetSum) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${cfg.a} + ${cfg.b} = 10 + ${remainRight} = ${targetSum}`,
        praiseText: `Boss 关通关！你已经彻底掌握「凑十法」口算神技！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`再数数看：1 根发光 10 能量棒 + 右边剩 ${remainRight} 块 = 多少？`);
    }
  };

  return (
    <div className="flex flex-col gap-4 select-none">
      {/* Live Color-Coded Split Equation Header */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[20px] sm:text-[24px] font-black tracking-tight">
          <span className="text-orange-400">{cfg.a}</span>
          <span className="text-slate-400">+</span>
          <span className="text-sky-400">{cfg.b}</span>
          <span className="text-slate-400">=</span>
          {isTenFull ? (
            <>
              <span className="px-2.5 py-0.5 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-300 animate-pulse">
                10
              </span>
              <span className="text-slate-400">+</span>
              <span className="text-emerald-400">{remainRight}</span>
              <span className="text-slate-400">=</span>
              <span className="text-yellow-300">
                {cfg.bossQuiz && !cleared ? '?' : targetSum}
              </span>
            </>
          ) : splitTake > 0 ? (
            <>
              <span className="text-orange-400">{cfg.a}</span>
              <span className="text-slate-400">+</span>
              <span className="px-2 py-0.5 rounded-lg bg-sky-400/20 text-sky-300 border border-sky-400/40">
                {splitTake}
              </span>
              <span className="text-slate-400">+</span>
              <span className="text-emerald-400">{remainRight}</span>
            </>
          ) : (
            <span className="text-slate-300">?</span>
          )}
        </div>
        <div className="text-[12px] text-slate-400 mt-1">
          {!merged
            ? splitTake === 0
              ? `👆 第 1 步：点击右边蓝色积木的切缝，把 ${cfg.b} 掰成两截！`
              : `👆 第 2 步：已掰出 ${splitTake} 块！点击中间「磁吸凑满 10」把它送进左边能量槽！`
            : cfg.bossQuiz && !cleared
              ? `🔥 能量棒已合成 10！快选出 10 + ${remainRight} 的最终答案：`
              : `✨ 能量凑十完成！看大数 ${cfg.a}，拆小数 ${cfg.b} 成 ${needToTen} 和 ${remainRight}！`}
        </div>
      </div>

      {/* Interactive Physical Stage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
        {/* LEFT: 10-Frame Glowing Energy Tank */}
        <div
          className={`rounded-2xl p-4 border-2 transition-all duration-300 flex flex-col justify-between ${
            isTenFull
              ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.28)]'
              : 'bg-slate-800/80 border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12.5px] font-bold text-orange-300">
              {isTenFull ? '⚡ 黄金 10 能量棒（已合成！）' : `🔋 10 格能量槽（已有 ${cfg.a} 块）`}
            </span>
            {!isTenFull && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300">
                还缺 {needToTen} 格满 10
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }).map((_, idx) => {
              const isOriginalA = idx < cfg.a;
              const isFilledBySplit = merged && idx >= cfg.a && idx < tankCount;
              return (
                <div
                  key={idx}
                  className={`h-11 sm:h-12 rounded-xl flex items-center justify-center font-black text-[14px] transition-all duration-300 ${
                    isTenFull
                      ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-slate-950 scale-[1.03] shadow-md'
                      : isOriginalA
                        ? 'bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow'
                        : isFilledBySplit
                          ? 'bg-gradient-to-br from-sky-400 to-cyan-500 text-slate-950'
                          : 'border-2 border-dashed border-amber-400/50 bg-amber-400/5 text-amber-300/60 animate-pulse'
                  }`}
                >
                  {isOriginalA || isFilledBySplit ? idx + 1 : '+'}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Interactive Splittable Block Bar */}
        <div className="rounded-2xl p-4 bg-slate-800/80 border-2 border-slate-700 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-bold text-sky-300">
              {merged
                ? `🟢 剩下的积木：${remainRight} 块`
                : `✂️ 点击积木选择要掰出几块（共 ${cfg.b} 块）`}
            </span>
            {splitTake > 0 && !merged && (
              <button
                type="button"
                onClick={() => {
                  setSplitTake(0);
                  setWarnText(null);
                  mathSfx.playPop();
                }}
                className="text-[11px] font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> 重掰
              </button>
            )}
          </div>

          {/* Clickable Cube Array with physical gap at split point! */}
          <div className="flex items-center justify-center flex-wrap gap-1.5 min-h-[96px]">
            {Array.from({ length: cfg.b }).map((_, idx) => {
              const num = idx + 1;
              const isTaken = idx < splitTake;
              const isSplitBorder = splitTake > 0 && idx === splitTake;
              const showGuidedHint = cfg.guided && !merged && num === needToTen && splitTake === 0;

              if (merged && isTaken) return null;

              return (
                <React.Fragment key={idx}>
                  {isSplitBorder && !merged && (
                    <div className="w-3 sm:w-5 flex items-center justify-center text-amber-400 font-black text-[14px]">
                      ⚡
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={merged}
                    onClick={() => handleCutAt(num)}
                    className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl font-black text-[15px] transition-all duration-200 active:scale-90 ${
                      merged
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-md'
                        : isTaken
                          ? 'bg-gradient-to-br from-sky-300 to-cyan-500 text-slate-950 -translate-y-1.5 shadow-[0_6px_16px_rgba(56,189,248,0.45)] ring-2 ring-white'
                          : 'bg-sky-500/25 border-2 border-sky-400/60 text-sky-100 hover:bg-sky-500/40'
                    }`}
                  >
                    {merged ? idx - splitTake + 1 : num}
                    {showGuidedHint && (
                      <span className="absolute -top-2.5 -right-2 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black shadow animate-bounce">
                        点这
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Snap Action Button */}
          {!merged ? (
            <button
              type="button"
              onClick={handleMergeIntoTen}
              className={`w-full h-11 rounded-xl font-extrabold text-[14px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
                splitTake === needToTen
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_6px_20px_rgba(251,191,36,0.4)]'
                  : 'bg-slate-700 text-white hover:bg-slate-600'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              {splitTake > 0
                ? `把掰出的 ${splitTake} 块磁吸进左边能量槽！`
                : `先点上方积木掰出 ${cfg.guided ? needToTen : '?'} 块`}
            </button>
          ) : (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-2 text-center text-[13px] font-bold text-emerald-300">
              <Sparkles className="w-4 h-4 inline mr-1" />
              左边 10 + 右边 {remainRight} = {cfg.bossQuiz && !cleared ? '？' : targetSum}
            </div>
          )}
        </div>
      </div>

      {/* Boss Level Abstract Verification Choice */}
      {cfg.bossQuiz && merged && !cleared && (
        <div className="rounded-2xl bg-indigo-500/15 border border-indigo-400/40 p-3.5 space-y-2.5">
          <div className="text-center text-[13.5px] font-bold text-indigo-200">
            🏆 Boss 终极验证：快速选出 {cfg.a} + {cfg.b} 的最终得数！
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {cfg.bossQuiz.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handlePickBossAnswer(opt)}
                className={`h-12 rounded-xl font-black text-[18px] transition-all active:scale-95 ${
                  selectedAnswer === opt && opt !== targetSum
                    ? 'bg-rose-500/30 border-2 border-rose-400 text-rose-200'
                    : 'bg-white/10 hover:bg-white/20 border border-white/20 text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[13px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
