import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface ChocoProblem {
  rows: number;
  cols: number;
  isBossQuiz: boolean;
}

function initialForLevel(level: 1 | 2 | 3): ChocoProblem {
  if (level === 1) return { rows: 6, cols: 13, isBossQuiz: false };
  if (level === 2) return { rows: 7, cols: 14, isBossQuiz: false };
  return { rows: 8, cols: 16, isBossQuiz: true };
}

function makeRandomChoco(level: 1 | 2 | 3, prev: ChocoProblem): ChocoProblem {
  for (let tries = 0; tries < 20; tries++) {
    const rows = 3 + Math.floor(Math.random() * 7); // 3..9
    const cols = 12 + Math.floor(Math.random() * 7); // 12..18
    if (rows !== prev.rows || cols !== prev.cols) {
      return { rows, cols, isBossQuiz: level === 3 };
    }
  }
  return { rows: 5, cols: 17, isBossQuiz: level === 3 };
}

export const ChocoDistEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const [prob, setProb] = useState<ChocoProblem>(() => initialForLevel(level));
  const [cutCol, setCutCol] = useState<number>(6);
  const [cutConfirmed, setCutConfirmed] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customRows, setCustomRows] = useState(6);
  const [customCols, setCustomCols] = useState(15);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: ChocoProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    const p = nextProb || prob;
    if (nextProb) setProb(nextProb);
    setCutCol(Math.min(6, p.cols - 2));
    setCutConfirmed(false);
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const total = prob.rows * prob.cols;
  const leftCols = Math.max(1, Math.min(prob.cols - 1, cutCol));
  const rightCols = prob.cols - leftCols;
  const leftArea = prob.rows * leftCols;
  const rightArea = prob.rows * rightCols;
  const isGoldenCut = leftCols === 10;
  const bossQuiz = [total - prob.rows, total, total + prob.rows];

  const totalSteps = prob.isBossQuiz ? 3 : 2;
  const currentStep = cutConfirmed ? (prob.isBossQuiz && !cleared ? 3 : totalSteps) : isGoldenCut ? 2 : 1;

  const instruction = !cutConfirmed
    ? isGoldenCut
      ? `太棒啦！切在「10 列」处，左边 ${prob.rows}×10=${leftArea} 超好口算！点下方金色按钮切开验证！`
      : `把下面「🔪 移动切刀」滑块向右拖到「10 + ${prob.cols - 10} 列」，把 ${prob.cols} 拆成整十最好算！`
    : prob.isBossQuiz && !cleared
      ? `巧克力已切好！口算紫色 ${leftArea} + 粉色 ${rightArea}，选出总数：`
      : `学会啦！${prob.rows} × ${prob.cols} = ${leftArea} + ${rightArea} = ${total}！点「🎲 换一题」再练一道！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(`看老师演一遍！把切刀拖到 10 列，这样左边 ${prob.rows} 乘 10 等于 ${prob.rows * 10}，右边 ${prob.rows} 乘 ${prob.cols - 10} 等于 ${prob.rows * (prob.cols - 10)}！`, true);
    const steps = [7, 8, 9, 10];
    const ids: number[] = [];
    steps.forEach((col, i) => {
      ids.push(
        window.setTimeout(() => {
          setCutCol(col);
          if (col === 10) mathSfx.playSnap();
          else mathSfx.playPop(i);
        }, 550 + i * 380)
      );
    });
    ids.push(
      window.setTimeout(() => {
        setCutConfirmed(true);
        mathSfx.playSlice();
      }, 2400)
    );
    ids.push(
      window.setTimeout(() => {
        setCutCol(6);
        setCutConfirmed(false);
        setDemoRunning(false);
        mathVoice.speak('轮到你啦！把下面滑块拖到 10 列吧！', true);
      }, 4500)
    );
    demoTimers.current = ids;
  };

  const handleSlide = (val: number) => {
    if (demoRunning) return;
    setCutCol(val);
    setCutConfirmed(false);
    setWarnText(null);
    if (val === 10) mathSfx.playSnap();
    else mathSfx.playPop(val - 7);
  };

  const handleConfirmCut = () => {
    if (demoRunning) return;
    if (!isGoldenCut) {
      mathSfx.playWarn();
      setWarnText(`现在切成 ${leftCols} 列和 ${rightCols} 列，心算还不够快！把滑块拖到「10 + ${prob.cols - 10} 列」试试！`);
      return;
    }
    mathSfx.playSlice();
    setCutConfirmed(true);
    setWarnText(null);
    if (!prob.isBossQuiz) {
      window.setTimeout(() => {
        setCleared(true);
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `${prob.rows} × ${prob.cols} = (${prob.rows} × 10) + (${prob.rows} × ${rightCols}) = ${leftArea} + ${rightArea} = ${total}`,
          praiseText: `漂亮！把 ${prob.cols} 切成整十 10 和 ${rightCols}，两块巧克力心算一加就是 ${total}！`,
          stars: 3,
        });
      }, 500);
    }
  };

  const handleBossPick = (ans: number) => {
    if (cleared || demoRunning) return;
    if (ans === total) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${prob.rows} × ${prob.cols} = ${leftArea} + ${rightArea} = ${total}`,
        praiseText: `乘法分配律 Boss 通关！${leftArea} + ${rightArea} = ${total} 一眼秒算！`,
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`再算一次：紫色大块 ${leftArea} + 粉色小块 ${rightArea} = 多少？`);
    }
  };

  const applyCustom = () => {
    const r = Math.max(2, Math.min(9, Math.round(customRows)));
    const c = Math.max(11, Math.min(19, Math.round(customCols)));
    setCustomRows(r);
    setCustomCols(c);
    setCustomOpen(false);
    resetInteraction({ rows: r, cols: c, isBossQuiz: level === 3 });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={totalSteps}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(makeRandomChoco(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCustomRows(prob.rows);
          setCustomCols(prob.cols);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="text-slate-300 font-bold">自定乘法：</span>
            <input
              type="number"
              min={2}
              max={9}
              value={customRows}
              onChange={(e) => setCustomRows(Number(e.target.value))}
              className="w-14 h-8 px-2 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300"
            />
            <span className="font-black text-white">×</span>
            <input
              type="number"
              min={11}
              max={19}
              value={customCols}
              onChange={(e) => setCustomCols(Number(e.target.value))}
              className="w-16 h-8 px-2 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-pink-300"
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

      {/* Live Synced Distributive Equation */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 text-[17px] sm:text-[22px] font-black">
          <span className="text-white">
            {prob.rows} × {prob.cols}
          </span>
          <span className="text-slate-400">=</span>
          <span className="px-2 py-0.5 rounded-lg bg-violet-500/25 border border-violet-400/50 text-violet-300">
            {prob.rows} × {leftCols}
          </span>
          <span className="text-slate-400">+</span>
          <span className="px-2 py-0.5 rounded-lg bg-pink-500/25 border border-pink-400/50 text-pink-300">
            {prob.rows} × {rightCols}
          </span>
          <span className="text-slate-400">=</span>
          <span className="text-violet-300">{leftArea}</span>
          <span className="text-slate-400">+</span>
          <span className="text-pink-300">{rightArea}</span>
          <span className="text-slate-400">=</span>
          <span className="text-amber-300">{prob.isBossQuiz && !cleared && !demoRunning ? '?' : total}</span>
        </div>
      </div>

      {/* Interactive Chocolate Grid Visually Splitting Apart */}
      <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-3 sm:p-4 overflow-hidden">
        <div className="flex items-center justify-center gap-2 sm:gap-4">
          <div className="text-[12px] font-extrabold text-amber-300 shrink-0 text-center">
            <div>{prob.rows}</div>
            <div className="text-[10px] text-slate-400">行</div>
          </div>

          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <div className="text-[12px] font-black text-violet-300">
              {leftCols} 列 → {leftArea} 块
            </div>
            <div
              className={`grid gap-[2.5px] p-1.5 rounded-xl border-2 transition-all duration-200 ${
                isGoldenCut
                  ? 'bg-violet-500/20 border-amber-400 shadow-[0_0_20px_rgba(139,92,246,0.35)]'
                  : 'bg-violet-500/15 border-violet-400/50'
              }`}
              style={{ gridTemplateColumns: `repeat(${leftCols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: leftArea }).map((_, i) => (
                <div
                  key={i}
                  className="w-3 h-3 sm:w-4.5 sm:h-4.5 rounded-[3px] bg-gradient-to-br from-violet-400 to-purple-700 border border-white/15"
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center self-stretch py-3 shrink-0">
            <Scissors className={`w-4 h-4 ${isGoldenCut ? 'text-amber-300 animate-bounce' : 'text-slate-400'}`} />
            <div
              className={`w-[2px] flex-1 my-1 border-r-2 border-dashed ${
                isGoldenCut ? 'border-amber-300' : 'border-slate-500'
              }`}
            />
          </div>

          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <div className="text-[12px] font-black text-pink-300">
              {rightCols} 列 → {rightArea} 块
            </div>
            <div
              className={`grid gap-[2.5px] p-1.5 rounded-xl border-2 transition-all duration-200 ${
                isGoldenCut
                  ? 'bg-pink-500/20 border-amber-400 shadow-[0_0_20px_rgba(236,72,153,0.35)]'
                  : 'bg-pink-500/15 border-pink-400/50'
              }`}
              style={{ gridTemplateColumns: `repeat(${rightCols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: rightArea }).map((_, i) => (
                <div
                  key={i}
                  className="w-3 h-3 sm:w-4.5 sm:h-4.5 rounded-[3px] bg-gradient-to-br from-pink-400 to-rose-600 border border-white/15"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cutter Slider + Confirm Button */}
      <div
        className={`rounded-2xl bg-slate-800/80 border-2 p-3.5 space-y-3 transition-all ${
          !isGoldenCut ? 'border-amber-400/70' : 'border-white/10'
        }`}
      >
        <div className="flex items-center gap-3">
          <span className="text-[12.5px] font-bold text-amber-300 shrink-0">👉 拖动切刀：</span>
          <input
            type="range"
            min={1}
            max={prob.cols - 1}
            step={1}
            value={leftCols}
            disabled={demoRunning}
            onChange={(e) => handleSlide(Number(e.target.value))}
            className="flex-1 accent-amber-400 h-2 cursor-pointer"
          />
          <span className="text-[13px] font-black text-amber-300 shrink-0 min-w-[68px] text-right">
            {leftCols} + {rightCols} 列
          </span>
        </div>

        {!cutConfirmed ? (
          <button
            type="button"
            disabled={demoRunning}
            onClick={handleConfirmCut}
            className={`w-full h-11 rounded-xl font-extrabold text-[14px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
              isGoldenCut
                ? 'bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 shadow-lg ring-2 ring-white animate-pulse'
                : 'bg-slate-700 text-white hover:bg-slate-600'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {isGoldenCut ? `👆 点我切开！验证 ${leftArea} + ${rightArea}` : '把上方切刀滑到 10 列再点我'}
          </button>
        ) : prob.isBossQuiz && !cleared && !demoRunning ? (
          <div className="space-y-2">
            <div className="text-center text-[13px] font-bold text-amber-300">
              🏆 最后一步：{leftArea} + {rightArea} 一共有多少块巧克力？
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {bossQuiz.map((opt) => (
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
