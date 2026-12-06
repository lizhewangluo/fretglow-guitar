import React, { useEffect, useRef, useState } from 'react';
import { Scale, RotateCcw, Divide, Minus, AlertTriangle } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface EqProblem {
  coeff: number;
  leftConst: number;
  xAnswer: number;
}

function initialForLevel(level: 1 | 2 | 3): EqProblem {
  if (level === 1) return { coeff: 1, leftConst: 3, xAnswer: 5 };
  if (level === 2) return { coeff: 2, leftConst: 3, xAnswer: 4 };
  return { coeff: 3, leftConst: 4, xAnswer: 5 };
}

function randomEqProblem(level: 1 | 2 | 3, prev: EqProblem): EqProblem {
  for (let i = 0; i < 20; i++) {
    const coeff = level === 1 ? 1 : level === 2 ? 2 : 3 + Math.floor(Math.random() * 2); // 3 or 4
    const leftConst = 2 + Math.floor(Math.random() * 5); // 2..6
    const xAnswer = 2 + Math.floor(Math.random() * 7); // 2..8
    if (coeff !== prev.coeff || leftConst !== prev.leftConst || xAnswer !== prev.xAnswer) {
      return { coeff, leftConst, xAnswer };
    }
  }
  return { coeff: level, leftConst: 4, xAnswer: 6 };
}

export const BalanceEquationEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prob, setProb] = useState<EqProblem>(() => initialForLevel(level));

  const initRight = prob.coeff * prob.xAnswer + prob.leftConst;
  const [leftX, setLeftX] = useState(prob.coeff);
  const [leftNum, setLeftNum] = useState(prob.leftConst);
  const [rightNum, setRightNum] = useState(initRight);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cCoeff, setCCoeff] = useState(2);
  const [cLeft, setCLeft] = useState(4);
  const [cAns, setCAns] = useState(6);

  const angleRef = useRef(0);
  const velRef = useRef(0);
  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const stateRef = useRef({ leftX, leftNum, rightNum, xVal: prob.xAnswer, cleared: false });
  stateRef.current = { leftX, leftNum, rightNum, xVal: prob.xAnswer, cleared: cleared || (demoRunning && leftX === 1 && leftNum === 0) };

  const resetInteraction = (nextProb?: EqProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    const p = nextProb || prob;
    if (nextProb) setProb(nextProb);
    setLeftX(p.coeff);
    setLeftNum(p.leftConst);
    setRightNum(p.coeff * p.xAnswer + p.leftConst);
    setWarnText(null);
    setCleared(false);
    angleRef.current = 0;
    velRef.current = 0;
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const leftWeight = leftX * prob.xAnswer + leftNum;
  const rightWeight = rightNum;
  const isBalanced = leftWeight === rightWeight;
  const isSolved = isBalanced && leftX === 1 && leftNum === 0;

  useEffect(() => {
    if (isSolved && !cleared && !demoRunning) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      window.setTimeout(() => {
        onLevelComplete({
          formulaText: `${prob.coeff > 1 ? `${prob.coeff}x` : 'x'} + ${prob.leftConst} = ${initRight}  ⇒  x = ${prob.xAnswer}`,
          praiseText: `等式天平大师！两边同步操作稳稳保住平衡，解出了神秘礼盒 x = ${prob.xAnswer}！`,
          stars: 3,
        });
      }, 550);
    }
  }, [isSolved, cleared, demoRunning, prob, initRight, onLevelComplete]);

  const totalSteps = prob.coeff > 1 ? 2 : 1;
  const currentStep = !isBalanced ? 1 : leftNum > 0 ? 1 : totalSteps;
  const instruction = cleared
    ? `太棒啦！神秘礼盒打开：x = ${prob.xAnswer}！点「🎲 换一题」解一道新方程！`
    : !isBalanced
      ? '哎呀天平歪啦！右边更重了，快点下方绿色按钮「补拿右边 1 个砝码」恢复平衡！'
      : leftNum > 0
        ? `要把左边的 ${leftNum} 个黄色砝码清掉！连点下方闪光的「⚖️ 两边同时减 1」按钮（还需点 ${leftNum} 次）！`
        : `散装砝码清空啦！左边有 ${leftX} 个 x，点下方闪光的「✂️ 两边同时除以 ${leftX}」解出 1 个 x！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    mathVoice.speak(
      `看老师演一遍！左边多出 ${prob.leftConst} 个砝码，我们两边同时一个一个拿走，保持天平平衡！`,
      true
    );
    const ids: number[] = [];
    let delay = 850;
    for (let i = 1; i <= prob.leftConst; i++) {
      const remL = prob.leftConst - i;
      const remR = initRight - i;
      ids.push(
        window.setTimeout(() => {
          setLeftNum(remL);
          setRightNum(remR);
          mathSfx.playChime();
        }, delay)
      );
      delay += 520;
    }
    if (prob.coeff > 1) {
      ids.push(
        window.setTimeout(() => {
          mathVoice.speak(`现在两边同时除以 ${prob.coeff}，立刻算出 x 等于 ${prob.xAnswer}！`, true);
          setLeftX(1);
          setRightNum(prob.xAnswer);
          mathSfx.playSnap();
        }, delay + 350)
      );
      delay += 950;
    }
    ids.push(
      window.setTimeout(() => {
        setLeftX(prob.coeff);
        setLeftNum(prob.leftConst);
        setRightNum(initRight);
        setDemoRunning(false);
        mathVoice.speak('轮到你亲手配平天平啦！先点下面的两边同时减 1 按钮！', true);
      }, delay + 1700)
    );
    demoTimers.current = ids;
  };

  // 60fps Real Physics Spring-Damped Scale Canvas
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 235;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const st = stateRef.current;
      const diff = st.rightNum - (st.leftX * st.xVal + st.leftNum);
      const targetAngle = Math.max(-0.26, Math.min(0.26, diff * 0.14));
      velRef.current += (targetAngle - angleRef.current) * 0.14;
      velRef.current *= 0.8;
      angleRef.current += velRef.current;

      const cx = W / 2;
      const pivotY = H * 0.36;
      const beamHalf = Math.min(W * 0.34, 150);
      const ang = angleRef.current;

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx - 26, H - 14);
      ctx.lineTo(cx + 26, H - 14);
      ctx.lineTo(cx, pivotY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 56, H - 16, 112, 8);

      const lx = cx - Math.cos(ang) * beamHalf;
      const ly = pivotY - Math.sin(ang) * beamHalf;
      const rx = cx + Math.cos(ang) * beamHalf;
      const ry = pivotY + Math.sin(ang) * beamHalf;

      const balancedNow = Math.abs(diff) === 0;
      ctx.strokeStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rx, ry);
      ctx.stroke();

      ctx.fillStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.beginPath();
      ctx.arc(cx, pivotY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '800 12.5px -apple-system,sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = balancedNow ? '#34D399' : '#FB7185';
      ctx.fillText(balancedNow ? '⚖️ 天平平衡（等式成立）' : '⚠️ 天平歪斜（失衡！）', 14, 24);

      const ropeLen = Math.min(60, H * 0.24);
      const panW = Math.min(118, W * 0.32);

      const drawPan = (px: number, py: number, isLeft: boolean) => {
        const panY = py + ropeLen;
        ctx.strokeStyle = 'rgba(203,213,225,0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - panW * 0.42, panY);
        ctx.moveTo(px, py);
        ctx.lineTo(px + panW * 0.42, panY);
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.fillRect(px - panW / 2, panY, panW, 7);

        if (isLeft) {
          const boxSize = 25;
          const totalItems = st.leftX + Math.min(st.leftNum, 6);
          const spacing = Math.min(26, (panW - 8) / Math.max(1, totalItems));
          const startX = px - ((totalItems - 1) * spacing) / 2;

          for (let i = 0; i < st.leftX; i++) {
            const bx = startX + i * spacing - boxSize / 2;
            const by = panY - boxSize - 2;
            ctx.fillStyle = st.cleared ? '#34D399' : '#8B5CF6';
            ctx.fillRect(bx, by, boxSize, boxSize);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx, by, boxSize, boxSize);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '900 13px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(st.cleared ? String(st.xVal) : 'x', bx + boxSize / 2, by + 17);
          }

          for (let j = 0; j < st.leftNum; j++) {
            const col = j % 4;
            const row = Math.floor(j / 4);
            const wx = startX + (st.leftX + col) * Math.min(20, spacing) - 8;
            const wy = panY - 17 - row * 17;
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.arc(wx + 8, wy + 7, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = '800 9.5px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('1', wx + 8, wy + 10.5);
          }

          ctx.fillStyle = '#E2E8F0';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          const lbl = st.leftNum > 0 ? `${st.leftX > 1 ? st.leftX : ''}x + ${st.leftNum}` : `${st.leftX > 1 ? st.leftX : ''}x`;
          ctx.fillText(lbl, px, panY + 24);
        } else {
          const perRow = 6;
          const showDots = Math.min(st.rightNum, 24);
          const cols = Math.min(perRow, showDots);
          for (let j = 0; j < showDots; j++) {
            const c = j % perRow;
            const r = Math.floor(j / perRow);
            const wx = px - ((cols - 1) * 16) / 2 + c * 16;
            const wy = panY - 9 - r * 15;
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.arc(wx, wy, 6.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = '800 8.5px -apple-system,sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('1', wx, wy + 3);
          }
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 13px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(st.rightNum), px, panY + 24);
        }
      };

      drawPan(lx, ly, true);
      drawPan(rx, ry, false);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleCheatLeftOnly = () => {
    if (cleared || demoRunning || leftNum <= 0) return;
    setLeftNum((v) => v - 1);
    mathSfx.playWarn();
    setWarnText('看！只拿走左边 1 个砝码，天平立刻歪倒啦！快点「补拿右边 1 个」恢复平衡！');
  };

  const handleFixRight = () => {
    if (rightNum <= 0 || demoRunning) return;
    setRightNum((v) => v - 1);
    mathSfx.playChime();
    setWarnText(null);
  };

  const handleSubBoth = () => {
    if (cleared || demoRunning) return;
    if (!isBalanced) {
      mathSfx.playWarn();
      setWarnText('天平现在还没平衡呢！先点「补拿右边 1 个」让天平恢复水平！');
      return;
    }
    if (leftNum <= 0) {
      mathSfx.playWarn();
      setWarnText(`左盘散装砝码清完啦！现在点「两边同时除以 ${leftX}」！`);
      return;
    }
    setLeftNum((v) => v - 1);
    setRightNum((v) => v - 1);
    setWarnText(null);
    mathSfx.playChime();
  };

  const handleDivideBoth = () => {
    if (cleared || demoRunning) return;
    if (!isBalanced) {
      mathSfx.playWarn();
      setWarnText('先让天平恢复平衡再做等分哦！');
      return;
    }
    if (leftNum > 0) {
      mathSfx.playWarn();
      setWarnText(`左盘还有 ${leftNum} 个散装砝码没清掉！先把两边同时减掉 ${leftNum} 个砝码！`);
      return;
    }
    if (leftX <= 1) return;
    setRightNum((v) => Math.round(v / leftX));
    setLeftX(1);
    setWarnText(null);
    mathSfx.playSnap();
  };

  const applyCustom = () => {
    const coeff = Math.max(1, Math.min(4, Math.round(cCoeff)));
    const leftConst = Math.max(1, Math.min(8, Math.round(cLeft)));
    const xAnswer = Math.max(1, Math.min(9, Math.round(cAns)));
    setCustomOpen(false);
    resetInteraction({ coeff, leftConst, xAnswer });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={totalSteps}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomEqProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCCoeff(prob.coeff);
          setCLeft(prob.leftConst);
          setCAns(prob.xAnswer);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <input type="number" min={1} max={4} value={cCoeff} onChange={(e) => setCCoeff(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-violet-300" />
            <span className="font-black">x +</span>
            <input type="number" min={1} max={8} value={cLeft} onChange={(e) => setCLeft(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <span className="font-black">= {cCoeff * cAns + cLeft}</span>
            <span className="text-slate-400">(设x=</span>
            <input type="number" min={1} max={9} value={cAns} onChange={(e) => setCAns(Number(e.target.value))} className="w-11 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-emerald-300" />
            <span className="text-slate-400">)</span>
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成方程
            </button>
          </div>
        }
      />

      {/* Live Equation Header */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="flex items-center justify-center gap-2 text-[22px] sm:text-[26px] font-black">
          <span className="text-violet-300">
            {leftX > 1 ? `${leftX}x` : 'x'}
            {leftNum > 0 ? ` + ${leftNum}` : ''}
          </span>
          <span className={isBalanced ? 'text-emerald-400' : 'text-rose-400'}>{isBalanced ? '=' : '≠'}</span>
          <span className="text-amber-300">{rightNum}</span>
        </div>
      </div>

      {/* 60fps Spring Physics Balance Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[220px] sm:h-[245px] relative">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <button
          type="button"
          onClick={() => resetInteraction()}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置天平
        </button>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {!isBalanced ? (
          <button
            type="button"
            disabled={demoRunning}
            onClick={handleFixRight}
            className="sm:col-span-2 h-12 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg ring-2 ring-white animate-pulse active:scale-95"
          >
            <Scale className="w-4 h-4" />
            👆 补拿走右边 1 个砝码（恢复平衡！）
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={cleared || demoRunning || leftNum <= 0}
              onClick={handleSubBoth}
              className={`h-12 rounded-xl font-extrabold text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 ${
                leftNum > 0
                  ? 'bg-gradient-to-r from-sky-400 to-indigo-500 text-white shadow-md ring-2 ring-amber-300 animate-pulse'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              <Minus className="w-4 h-4" />
              {leftNum > 0 ? `👆 两边同时减 1（剩 ${leftNum} 次）` : '散装砝码已清完 ✓'}
            </button>

            {prob.coeff > 1 ? (
              <button
                type="button"
                disabled={cleared || demoRunning || leftX <= 1}
                onClick={handleDivideBoth}
                className={`h-12 rounded-xl font-extrabold text-[13.5px] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 ${
                  leftNum === 0 && leftX > 1
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-lg ring-2 ring-white animate-pulse'
                    : 'bg-slate-700 text-white'
                }`}
              >
                <Divide className="w-4 h-4" />
                {leftNum === 0 && leftX > 1 ? `👆 两边同时除以 ${leftX}` : `两边同时除以 ${leftX}`}
              </button>
            ) : (
              <button
                type="button"
                disabled={cleared || demoRunning || leftNum <= 0}
                onClick={handleCheatLeftOnly}
                className="h-12 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 font-bold text-[13px] inline-flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40"
              >
                <AlertTriangle className="w-4 h-4" />
                😈 试试只拿左边 1 个会怎样？
              </button>
            )}

            {prob.coeff > 1 && leftNum > 0 && !cleared && !demoRunning && (
              <button
                type="button"
                onClick={handleCheatLeftOnly}
                className="sm:col-span-2 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 text-rose-200 font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 active:scale-95"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                好奇体验：如果偷偷只拿左边 1 个砝码，天平会怎样？
              </button>
            )}
          </>
        )}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          {warnText}
        </div>
      )}
    </div>
  );
};
