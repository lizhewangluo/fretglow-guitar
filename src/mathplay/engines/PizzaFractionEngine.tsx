import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles, RotateCcw } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface PizzaProblem {
  n1: number;
  d1: number;
  n2: number;
  d2: number;
}

const POOL: Record<1 | 2 | 3, PizzaProblem[]> = {
  1: [
    { n1: 1, d1: 2, n2: 1, d2: 4 },
    { n1: 1, d1: 3, n2: 1, d2: 6 },
    { n1: 1, d1: 2, n2: 1, d2: 6 },
    { n1: 2, d1: 3, n2: 1, d2: 6 },
    { n1: 1, d1: 4, n2: 3, d2: 8 },
  ],
  2: [
    { n1: 1, d1: 2, n2: 1, d2: 3 },
    { n1: 1, d1: 3, n2: 1, d2: 4 },
    { n1: 1, d1: 2, n2: 1, d2: 5 },
    { n1: 1, d1: 4, n2: 1, d2: 6 },
  ],
  3: [
    { n1: 2, d1: 3, n2: 1, d2: 4 },
    { n1: 3, d1: 5, n2: 1, d2: 4 },
    { n1: 1, d1: 3, n2: 2, d2: 5 },
    { n1: 1, d1: 2, n2: 2, d2: 5 },
  ],
};

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
function lcm(a: number, b: number): number {
  return (a * b) / gcd(a, b);
}

function describeWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

const PizzaSvg: React.FC<{
  totalSlices: number;
  filledSlices: number;
  fillColor: string;
  secondaryFilled?: number;
  secondaryColor?: string;
  size?: number;
}> = ({ totalSlices, filledSlices, fillColor, secondaryFilled = 0, secondaryColor = '#F59E0B', size = 136 }) => {
  const cx = 74;
  const cy = 74;
  const r = 64;
  const step = (Math.PI * 2) / totalSlices;

  return (
    <svg width={size} height={size} viewBox="0 0 148 148" className="drop-shadow-lg">
      <circle cx={cx} cy={cy} r={r + 5} fill="#B45309" stroke="#FDE68A" strokeWidth="2.5" />
      <circle cx={cx} cy={cy} r={r} fill="#1E293B" />
      {Array.from({ length: totalSlices }).map((_, i) => {
        const a0 = -Math.PI / 2 + i * step;
        const a1 = a0 + step;
        const isFirst = i < filledSlices;
        const isSecond = !isFirst && i < filledSlices + secondaryFilled;
        const fill = isFirst ? fillColor : isSecond ? secondaryColor : 'rgba(255,255,255,0.06)';
        const mid = (a0 + a1) / 2;
        const px = cx + r * 0.56 * Math.cos(mid);
        const py = cy + r * 0.56 * Math.sin(mid);
        return (
          <g key={i}>
            <path d={describeWedge(cx, cy, r, a0, a1)} fill={fill} stroke="#FEF3C7" strokeWidth={totalSlices > 12 ? 1.2 : 2} />
            {(isFirst || isSecond) && (
              <circle cx={px} cy={py} r={totalSlices > 10 ? 3 : 5} fill="rgba(255,255,255,0.45)" />
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const PizzaFractionEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const [prob, setProb] = useState<PizzaProblem>(() => POOL[level][0]);
  const [m1, setM1] = useState(1);
  const [m2, setM2] = useState(1);
  const [merged, setMerged] = useState(false);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cN1, setCN1] = useState(1);
  const [cD1, setCD1] = useState(2);
  const [cN2, setCN2] = useState(1);
  const [cD2, setCD2] = useState(3);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: PizzaProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setM1(1);
    setM2(1);
    setMerged(false);
    setWarnText(null);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(POOL[level][0]);
    return () => clearDemoTimers();
  }, [level]);

  const targetCommonD = lcm(prob.d1, prob.d2);
  const needM1 = Math.round(targetCommonD / prob.d1);
  const needM2 = Math.round(targetCommonD / prob.d2);
  const maxMult1 = Math.max(needM1, 3);
  const maxMult2 = Math.max(needM2, 3);

  const curN1 = prob.n1 * m1;
  const curD1 = prob.d1 * m1;
  const curN2 = prob.n2 * m2;
  const curD2 = prob.d2 * m2;
  const isSameUnit = curD1 === curD2;
  const sumN = curN1 + curN2;

  const needCutLeft = !merged && !isSameUnit && curD1 < targetCommonD;
  const needCutRight = !merged && !isSameUnit && !needCutLeft && curD2 < targetCommonD;

  const currentStep = merged ? 2 : isSameUnit ? 2 : 1;
  const instruction = merged
    ? `合体成功！同分母直接分子相加：${curN1}/${curD1} + ${curN2}/${curD2} = ${sumN}/${curD1}！点「🎲 换一题」再切一张！`
    : isSameUnit
      ? `通分成功！两张披萨现在都是 ${curD1} 等份，每片一样大！点下方发光按钮合并进大盘！`
      : needCutLeft
        ? `左边是 ${curD1} 份、右边是 ${curD2} 份，大小不同拼不起来！先点左边闪光的「魔法细切」把它切成 ${targetCommonD} 份！`
        : `左边已经切好啦！再点右边闪光的「魔法细切」，让右边也变成 ${targetCommonD} 份！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(
      `看老师演一遍！左边 ${prob.d1} 份、右边 ${prob.d2} 份大小不一样，我们要把它们都切成 ${targetCommonD} 份再合并！`,
      true
    );
    const ids: number[] = [];
    let delay = 900;
    for (let k = 2; k <= needM1; k++) {
      ids.push(
        window.setTimeout(() => {
          setM1(k);
          mathSfx.playSlice();
        }, delay)
      );
      delay += 650;
    }
    for (let k = 2; k <= needM2; k++) {
      ids.push(
        window.setTimeout(() => {
          setM2(k);
          mathSfx.playSlice();
        }, delay)
      );
      delay += 650;
    }
    ids.push(
      window.setTimeout(() => {
        setMerged(true);
        mathSfx.playSnap();
        mathVoice.speak(`份数一样啦！合并进大盘，等于 ${targetCommonD} 分之 ${prob.n1 * needM1 + prob.n2 * needM2}！`, true);
      }, delay + 200)
    );
    ids.push(
      window.setTimeout(() => {
        setM1(1);
        setM2(1);
        setMerged(false);
        setDemoRunning(false);
        mathVoice.speak('轮到你啦！点下面闪光的魔法细切按钮吧！', true);
      }, delay + 2400)
    );
    demoTimers.current = ids;
  };

  const handleNewRandom = () => {
    const all = [...POOL[level], ...POOL[1], ...POOL[2], ...POOL[3]];
    const diff = all.filter((p) => p.n1 !== prob.n1 || p.d1 !== prob.d1 || p.n2 !== prob.n2 || p.d2 !== prob.d2);
    const pick = diff[Math.floor(Math.random() * diff.length)] || POOL[level][0];
    resetInteraction(pick);
  };

  const applyCustom = () => {
    const d1 = Math.max(2, Math.min(6, Math.round(cD1)));
    const d2 = Math.max(2, Math.min(6, Math.round(cD2)));
    const n1 = Math.max(1, Math.min(d1 - 1, Math.round(cN1)));
    let n2 = Math.max(1, Math.min(d2 - 1, Math.round(cN2)));
    if (n1 / d1 + n2 / d2 > 1.001) {
      n2 = Math.max(1, Math.floor((1 - n1 / d1) * d2));
    }
    setCN1(n1);
    setCD1(d1);
    setCN2(n2);
    setCD2(d2);
    setCustomOpen(false);
    resetInteraction({ n1, d1, n2, d2 });
  };

  const handleSlice1 = () => {
    if (merged || demoRunning) return;
    setWarnText(null);
    setM1((v) => (v >= maxMult1 ? 1 : v + 1));
    mathSfx.playSlice();
  };

  const handleSlice2 = () => {
    if (merged || demoRunning) return;
    setWarnText(null);
    setM2((v) => (v >= maxMult2 ? 1 : v + 1));
    mathSfx.playSlice();
  };

  const handleMerge = () => {
    if (demoRunning) return;
    if (!isSameUnit) {
      mathSfx.playWarn();
      setWarnText(
        `左边每片是 1/${curD1}，右边每片是 1/${curD2}，大小不一样拼不进同一个盘子！请把两张披萨都细切成 ${targetCommonD} 份！`
      );
      return;
    }
    setWarnText(null);
    setMerged(true);
    mathSfx.playSnap();
    window.setTimeout(() => {
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${prob.n1}/${prob.d1} + ${prob.n2}/${prob.d2} = ${curN1}/${curD1} + ${curN2}/${curD2} = ${sumN}/${curD1}`,
        praiseText: `通分大师！把两张披萨都细切成 ${curD1} 等份后，每片一样大，直接 ${curN1} + ${curN2} = ${sumN} 份！`,
        stars: 3,
      });
    }, 550);
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={2}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={handleNewRandom}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCN1(prob.n1);
          setCD1(prob.d1);
          setCN2(prob.n2);
          setCD2(prob.d2);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-slate-300 font-bold">自定分数：</span>
            <input type="number" min={1} max={5} value={cN1} onChange={(e) => setCN1(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-rose-300" />
            <span>/</span>
            <input type="number" min={2} max={6} value={cD1} onChange={(e) => setCD1(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-rose-300" />
            <span className="font-black px-1">+</span>
            <input type="number" min={1} max={5} value={cN2} onChange={(e) => setCN2(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span>/</span>
            <input type="number" min={2} max={6} value={cD2} onChange={(e) => setCD2(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      {/* Live Color-Coded Fraction Formula */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center flex-wrap gap-2 text-[20px] sm:text-[24px] font-black">
          <span className="text-rose-400">
            {prob.n1}/{prob.d1}
          </span>
          <span className="text-slate-400">+</span>
          <span className="text-amber-400">
            {prob.n2}/{prob.d2}
          </span>
          <span className="text-slate-400">=</span>
          <span
            className={`px-2 py-0.5 rounded-lg border ${
              isSameUnit ? 'bg-emerald-500/20 border-emerald-400 text-rose-300' : 'bg-white/5 border-white/15 text-rose-300'
            }`}
          >
            {curN1}/{curD1}
          </span>
          <span className="text-slate-400">+</span>
          <span
            className={`px-2 py-0.5 rounded-lg border ${
              isSameUnit ? 'bg-emerald-500/20 border-emerald-400 text-amber-300' : 'bg-white/5 border-white/15 text-amber-300'
            }`}
          >
            {curN2}/{curD2}
          </span>
          {merged && (
            <>
              <span className="text-slate-400">=</span>
              <span className="px-2.5 py-0.5 rounded-xl bg-emerald-400/25 border border-emerald-400 text-emerald-300">
                {sumN}/{curD1}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Interactive Pizzas Stage */}
      {!merged ? (
        <div className="grid grid-cols-2 gap-3">
          <div
            className={`rounded-2xl p-3 border-2 flex flex-col items-center gap-2 transition-all ${
              isSameUnit
                ? 'bg-emerald-500/10 border-emerald-400/70'
                : needCutLeft
                  ? 'bg-slate-800/90 border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.25)]'
                  : 'bg-slate-800/80 border-slate-700'
            }`}
          >
            <div className="text-[13px] font-extrabold text-rose-300">
              番茄披萨：{curN1}/{curD1}
            </div>
            <PizzaSvg totalSlices={curD1} filledSlices={curN1} fillColor="#FB7185" size={130} />
            <button
              type="button"
              disabled={demoRunning}
              onClick={handleSlice1}
              className={`w-full h-10 rounded-xl font-bold text-[12.5px] inline-flex items-center justify-center gap-1 active:scale-95 ${
                needCutLeft
                  ? 'bg-amber-400 text-slate-950 font-black animate-pulse shadow'
                  : 'bg-rose-500/20 border border-rose-400/60 text-rose-200'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              {needCutLeft ? `👆 点我细切（${curD1}份）` : `魔法细切（${curD1}份）`}
            </button>
          </div>

          <div
            className={`rounded-2xl p-3 border-2 flex flex-col items-center gap-2 transition-all ${
              isSameUnit
                ? 'bg-emerald-500/10 border-emerald-400/70'
                : needCutRight
                  ? 'bg-slate-800/90 border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.25)]'
                  : 'bg-slate-800/80 border-slate-700'
            }`}
          >
            <div className="text-[13px] font-extrabold text-amber-300">
              芝士披萨：{curN2}/{curD2}
            </div>
            <PizzaSvg totalSlices={curD2} filledSlices={curN2} fillColor="#FBBF24" size={130} />
            <button
              type="button"
              disabled={demoRunning}
              onClick={handleSlice2}
              className={`w-full h-10 rounded-xl font-bold text-[12.5px] inline-flex items-center justify-center gap-1 active:scale-95 ${
                needCutRight
                  ? 'bg-amber-400 text-slate-950 font-black animate-pulse shadow'
                  : 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              {needCutRight ? `👆 点我细切（${curD2}份）` : `魔法细切（${curD2}份）`}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl p-5 bg-emerald-500/12 border-2 border-emerald-400 flex flex-col items-center gap-3">
          <div className="text-[15px] font-black text-emerald-300">
            🍽️ 大合体成功：{curN1} 片番茄 + {curN2} 片芝士 = {sumN}/{curD1} 张大披萨！
          </div>
          <PizzaSvg
            totalSlices={curD1}
            filledSlices={curN1}
            fillColor="#FB7185"
            secondaryFilled={curN2}
            secondaryColor="#FBBF24"
            size={162}
          />
          {!demoRunning && (
            <button
              type="button"
              onClick={() => resetInteraction()}
              className="text-[12px] text-slate-300 hover:text-white inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 再切一次玩玩
            </button>
          )}
        </div>
      )}

      {!merged && (
        <button
          type="button"
          disabled={demoRunning}
          onClick={handleMerge}
          className={`w-full h-12 rounded-xl font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 transition-all active:scale-95 ${
            isSameUnit
              ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-[0_6px_22px_rgba(52,211,153,0.45)] ring-2 ring-white animate-pulse'
              : 'bg-slate-700 text-white hover:bg-slate-600'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          {isSameUnit
            ? `👆 份数对齐（都是 ${curD1} 份）！一键合体进大盘`
            : '先把两张披萨切成同样份数，再点我合体'}
        </button>
      )}

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-center text-[12.5px] font-semibold text-rose-200 leading-relaxed">
          ⚠️ {warnText}
        </div>
      )}
    </div>
  );
};
