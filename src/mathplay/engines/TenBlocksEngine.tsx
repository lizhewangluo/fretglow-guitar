import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, RotateCcw, ArrowLeftRight } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface TenProblem {
  a: number;
  b: number;
  isBossQuiz: boolean;
}

function initialForLevel(level: 1 | 2 | 3): TenProblem {
  if (level === 1) return { a: 8, b: 5, isBossQuiz: false };
  if (level === 2) return { a: 7, b: 6, isBossQuiz: false };
  return { a: 8, b: 7, isBossQuiz: true };
}

function makeRandomTenProblem(level: 1 | 2 | 3, prev: TenProblem): TenProblem {
  const candidates: Array<[number, number]> = [];
  for (let a = 6; a <= 9; a++) {
    for (let b = 11 - a; b <= 9; b++) {
      if (a !== prev.a || b !== prev.b) candidates.push([a, b]);
    }
  }
  const [a, b] = candidates[Math.floor(Math.random() * candidates.length)] || [9, 5];
  return { a, b, isBossQuiz: level === 3 };
}

export const TenBlocksEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const [prob, setProb] = useState<TenProblem>(() => initialForLevel(level));
  const [splitTake, setSplitTake] = useState(0);
  const [merged, setMerged] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customA, setCustomA] = useState(9);
  const [customB, setCustomB] = useState(6);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: TenProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setSplitTake(0);
    setMerged(false);
    setWarnText(null);
    setSelectedAnswer(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const needToTen = 10 - prob.a;
  const targetSum = prob.a + prob.b;
  const remainRight = prob.b - splitTake;
  const tankCount = merged ? prob.a + splitTake : prob.a;
  const isTenFull = merged && tankCount === 10;
  const bossOptions = [targetSum - 1, targetSum, targetSum + 1];

  const totalSteps = prob.isBossQuiz ? 3 : 2;
  const currentStep = !merged ? (splitTake === needToTen ? 2 : 1) : prob.isBossQuiz && !cleared ? 3 : totalSteps;

  const instruction = !merged
    ? splitTake === needToTen
      ? `做对了！已经从 ${prob.b} 里掰出 ${needToTen} 块，点下方金色大按钮，把它磁吸进左边凑满 10！`
      : `左边有 ${prob.a} 块，还缺 ${needToTen} 块才满 10！点一下右边「${needToTen}号积木」把它掰成两截！`
    : prob.isBossQuiz && !cleared
      ? `左边已凑成黄金 10 能量棒，右边剩 ${remainRight} 块！选出 10 + ${remainRight} 的得数：`
      : `太棒啦！${prob.a} + ${prob.b} = 10 + ${remainRight} = ${targetSum}！点「🎲 换一题」继续挑战！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(`看老师演一遍！左边 ${prob.a} 块还差 ${needToTen} 块满 10，我们先点右边第 ${needToTen} 块掰开！`, true);
    const t1 = window.setTimeout(() => {
      setSplitTake(needToTen);
      mathSfx.playSlice();
    }, 1100);
    const t2 = window.setTimeout(() => {
      mathVoice.speak(`接着把这 ${needToTen} 块磁吸进左边凑满 10，右边剩 ${prob.b - needToTen} 块，答案就是 ${targetSum}！`, true);
      setMerged(true);
      mathSfx.playSnap();
    }, 2400);
    const t3 = window.setTimeout(() => {
      setSplitTake(0);
      setMerged(false);
      setDemoRunning(false);
      mathVoice.speak('看明白了吗？现在轮到你亲手操作一遍！', true);
    }, 4800);
    demoTimers.current = [t1, t2, t3];
  };

  const handleCutAt = (takeCount: number) => {
    if (merged || demoRunning) return;
    setWarnText(null);
    setSplitTake(takeCount);
    mathSfx.playSlice();
  };

  const handleMergeIntoTen = () => {
    if (demoRunning) return;
    if (splitTake <= 0) {
      mathSfx.playWarn();
      setWarnText(`先点右边蓝色的「${needToTen}号积木」，把 ${prob.b} 掰出 ${needToTen} 块来！`);
      return;
    }
    if (prob.a + splitTake !== 10) {
      mathSfx.playWarn();
      setWarnText(
        prob.a + splitTake < 10
          ? `现在 ${prob.a} + ${splitTake} = ${prob.a + splitTake}，还没满 10 哦，再点右边更靠后的积木多掰几块！`
          : `哎呀 ${prob.a} + ${splitTake} = ${prob.a + splitTake}，超过 10 啦！点「${needToTen}号积木」刚刚好！`
      );
      return;
    }
    setWarnText(null);
    setMerged(true);
    mathSfx.playSnap();

    if (!prob.isBossQuiz) {
      window.setTimeout(() => {
        setCleared(true);
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `${prob.a} + ${prob.b} = (${prob.a} + ${needToTen}) + ${prob.b - needToTen} = 10 + ${prob.b - needToTen} = ${targetSum}`,
          praiseText: `太棒了！把 ${prob.b} 掰成 ${needToTen} 和 ${prob.b - needToTen}，凑成发光 10 能量棒一秒出答案！`,
          stars: 3,
        });
      }, 550);
    }
  };

  const handlePickBossAnswer = (ans: number) => {
    if (cleared || demoRunning) return;
    setSelectedAnswer(ans);
    if (ans === targetSum) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${prob.a} + ${prob.b} = 10 + ${remainRight} = ${targetSum}`,
        praiseText: `Boss 关通关！你已经彻底掌握「凑十法」口算神技！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`再数数看：1 根发光 10 能量棒 + 右边剩 ${remainRight} 块 = 多少？`);
    }
  };

  const applyCustom = () => {
    const a = Math.max(5, Math.min(9, Math.round(customA)));
    const b = Math.max(11 - a, Math.min(9, Math.round(customB)));
    setCustomA(a);
    setCustomB(b);
    setCustomOpen(false);
    resetInteraction({ a, b, isBossQuiz: level === 3 });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={totalSteps}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(makeRandomTenProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCustomA(prob.a);
          setCustomB(prob.b);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="text-slate-300 font-bold">自定算式：</span>
            <input
              type="number"
              min={5}
              max={9}
              value={customA}
              onChange={(e) => setCustomA(Number(e.target.value))}
              className="w-14 h-8 px-2 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-orange-300"
            />
            <span className="font-black text-white">+</span>
            <input
              type="number"
              min={2}
              max={9}
              value={customB}
              onChange={(e) => setCustomB(Number(e.target.value))}
              className="w-14 h-8 px-2 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300"
            />
            <button
              type="button"
              onClick={applyCustom}
              className="h-8 px-3.5 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto"
            >
              生成这道题
            </button>
          </div>
        }
      />

      {/* Live Color-Coded Split Equation Header */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[22px] sm:text-[26px] font-black tracking-tight">
          <span className="text-orange-400">{prob.a}</span>
          <span className="text-slate-400">+</span>
          <span className="text-sky-400">{prob.b}</span>
          <span className="text-slate-400">=</span>
          {isTenFull ? (
            <>
              <span className="px-2.5 py-0.5 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-300">
                10
              </span>
              <span className="text-slate-400">+</span>
              <span className="text-emerald-400">{remainRight}</span>
              <span className="text-slate-400">=</span>
              <span className="text-yellow-300">{prob.isBossQuiz && !cleared && !demoRunning ? '?' : targetSum}</span>
            </>
          ) : splitTake > 0 ? (
            <>
              <span className="text-orange-400">{prob.a}</span>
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
              {isTenFull ? '⚡ 黄金 10 能量棒（已合成！）' : `🔋 10 格能量槽（已有 ${prob.a} 块）`}
            </span>
            {!isTenFull && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300">
                还缺 {needToTen} 格满 10
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 10 }).map((_, idx) => {
              const isOriginalA = idx < prob.a;
              const isFilledBySplit = merged && idx >= prob.a && idx < tankCount;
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
        <div
          className={`rounded-2xl p-4 bg-slate-800/80 border-2 flex flex-col justify-between gap-3 transition-all ${
            !merged && splitTake !== needToTen ? 'border-amber-400/70' : 'border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-bold text-sky-300">
              {merged
                ? `🟢 剩下的积木：${remainRight} 块`
                : `✂️ 点积木选要掰出几块（共 ${prob.b} 块）`}
            </span>
            {splitTake > 0 && !merged && !demoRunning && (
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

          <div className="flex items-center justify-center flex-wrap gap-1.5 min-h-[92px]">
            {Array.from({ length: prob.b }).map((_, idx) => {
              const num = idx + 1;
              const isTaken = idx < splitTake;
              const isSplitBorder = splitTake > 0 && idx === splitTake;
              const showHotBadge = !merged && !demoRunning && num === needToTen && splitTake !== needToTen;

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
                    disabled={merged || demoRunning}
                    onClick={() => handleCutAt(num)}
                    className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl font-black text-[15px] transition-all duration-200 active:scale-90 ${
                      merged
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-md'
                        : isTaken
                          ? 'bg-gradient-to-br from-sky-300 to-cyan-500 text-slate-950 -translate-y-1.5 shadow-[0_6px_16px_rgba(56,189,248,0.45)] ring-2 ring-white'
                          : showHotBadge
                            ? 'bg-sky-500/35 border-2 border-amber-400 text-white ring-2 ring-amber-400/50'
                            : 'bg-sky-500/25 border-2 border-sky-400/60 text-sky-100 hover:bg-sky-500/40'
                    }`}
                  >
                    {merged ? idx - splitTake + 1 : num}
                    {showHotBadge && (
                      <span className="absolute -top-3 -right-2 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[9.5px] font-black shadow animate-bounce">
                        点这
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {!merged ? (
            <button
              type="button"
              disabled={demoRunning}
              onClick={handleMergeIntoTen}
              className={`w-full h-11 rounded-xl font-extrabold text-[14px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
                splitTake === needToTen
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.5)] ring-2 ring-white animate-pulse'
                  : 'bg-slate-700 text-white hover:bg-slate-600'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
              {splitTake > 0
                ? `👆 点我！把 ${splitTake} 块磁吸进左边能量槽`
                : `先点上方第 ${needToTen} 块蓝色积木`}
            </button>
          ) : (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-2 text-center text-[13px] font-bold text-emerald-300">
              <Sparkles className="w-4 h-4 inline mr-1" />
              左边 10 + 右边 {remainRight} = {prob.isBossQuiz && !cleared && !demoRunning ? '？' : targetSum}
            </div>
          )}
        </div>
      </div>

      {prob.isBossQuiz && merged && !cleared && !demoRunning && (
        <div className="rounded-2xl bg-indigo-500/15 border-2 border-amber-400/60 p-3.5 space-y-2.5">
          <div className="text-center text-[13.5px] font-bold text-amber-200">
            🏆 最后一步：快选出 {prob.a} + {prob.b} 的最终得数！
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {bossOptions.map((opt) => (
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
