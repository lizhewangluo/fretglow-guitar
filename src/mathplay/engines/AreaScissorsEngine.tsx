import React, { useEffect, useRef, useState } from 'react';
import { Scissors, Sparkles, RotateCcw, Copy } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

interface AreaProblem {
  base: number;
  height: number;
  topBase: number; // used for level 3 trapezoid
}

function initialForLevel(level: 1 | 2 | 3): AreaProblem {
  if (level === 1) return { base: 6, height: 4, topBase: 4 };
  if (level === 2) return { base: 8, height: 5, topBase: 4 };
  return { base: 8, height: 5, topBase: 4 };
}

function randomAreaProblem(level: 1 | 2 | 3, prev: AreaProblem): AreaProblem {
  for (let i = 0; i < 20; i++) {
    if (level === 1) {
      const base = 5 + Math.floor(Math.random() * 6); // 5..10
      const height = 3 + Math.floor(Math.random() * 5); // 3..7
      if (base !== prev.base || height !== prev.height) return { base, height, topBase: 4 };
    } else if (level === 2) {
      const base = (3 + Math.floor(Math.random() * 4)) * 2; // 6, 8, 10, 12
      const height = 3 + Math.floor(Math.random() * 5); // 3..7
      if (base !== prev.base || height !== prev.height) return { base, height, topBase: 4 };
    } else {
      const topBase = 3 + Math.floor(Math.random() * 4); // 3..6
      const base = topBase + 2 * (1 + Math.floor(Math.random() * 3)); // topBase + 2/4/6 -> even sum!
      const height = 4 + Math.floor(Math.random() * 4); // 4..7
      if (base !== prev.base || height !== prev.height || topBase !== prev.topBase) {
        return { base, height, topBase };
      }
    }
  }
  return { base: 10, height: 5, topBase: 4 };
}

export const AreaScissorsEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [prob, setProb] = useState<AreaProblem>(() => initialForLevel(level));
  const [cutDone, setCutDone] = useState(false);
  const [slideProg, setSlideProg] = useState(0);
  const draggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartProgRef = useRef(0);

  const [cloned, setCloned] = useState(false);
  const [rotDeg, setRotDeg] = useState(0);
  const [bossPicked, setBossPicked] = useState<number | null>(null);
  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cBase, setCBase] = useState(8);
  const [cHeight, setCHeight] = useState(5);
  const [cTop, setCTop] = useState(4);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const resetInteraction = (nextProb?: AreaProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setCutDone(false);
    setSlideProg(0);
    setCloned(false);
    setRotDeg(0);
    setBossPicked(null);
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction(initialForLevel(level));
    return () => clearDemoTimers();
  }, [level]);

  const paraArea = prob.base * prob.height;
  const triArea = (prob.base * prob.height) / 2;
  const trapDouble = (prob.topBase + prob.base) * prob.height;
  const trapArea = trapDouble / 2;
  const bossOptions = Array.from(new Set([trapArea, Math.round(trapArea * 1.4), trapDouble])).sort((a, b) => a - b);

  // Trigger completion for L1 & L2 once snapped (not during demo!)
  useEffect(() => {
    if (cleared || demoRunning) return;
    if (level === 1 && cutDone && slideProg >= 0.98) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `平行四边形面积 = 长方形面积 = 底 ${prob.base} × 高 ${prob.height} = ${paraArea}`,
          praiseText: '剪拼成功！左侧小三角完美补到右边，平行四边形秒变长方形！',
          stars: 3,
        });
      }, 450);
    } else if (level === 2 && cloned && rotDeg >= 178) {
      setCleared(true);
      mathSfx.playSnap();
      window.setTimeout(() => {
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `三角形面积 = (${prob.base} × ${prob.height}) ÷ 2 = ${triArea}`,
          praiseText: '转得漂亮！两个一样的三角形拼成平行四边形，所以 1 个别忘除以 2！',
          stars: 3,
        });
      }, 450);
    }
  }, [level, cutDone, slideProg, cloned, rotDeg, cleared, demoRunning, prob, paraArea, triArea, onLevelComplete]);

  const totalSteps = level === 3 ? 3 : 2;
  const currentStep =
    level === 1
      ? !cutDone
        ? 1
        : 2
      : !cloned
        ? 1
        : rotDeg < 178
          ? 2
          : level === 3 && !cleared
            ? 3
            : totalSteps;

  const instruction =
    level === 1
      ? !cutDone
        ? `点下方闪光的「✂️ 咔嚓剪开」按钮，沿着红虚线高把左边小三角剪下来！`
        : slideProg < 0.98
          ? `剪开啦！把下面「👉 向右平移」滑块一直拉到 100%（或在画布里把黄色三角拖到右边）！`
          : `完美拼成长方形！面积 = ${prob.base} × ${prob.height} = ${paraArea}！点「🎲 换一题」继续！`
      : level === 2
        ? !cloned
          ? `点下方「✨ 复制一个相同的三角形」，准备拼成平行四边形！`
          : rotDeg < 178
            ? `把下面「🔄 旋转拼合」滑块向右一直拉到 180°，看两个三角形合体！`
            : `合体成功！1 个三角形 = (${prob.base} × ${prob.height}) ÷ 2 = ${triArea}！`
        : !cloned
          ? `点下方「✨ 复制一个相同的梯形」，准备双拼转化！`
          : rotDeg < 178
            ? `把下面「🔄 旋转拼合」滑块拉到 180°，拼成一个大平行四边形！`
            : !cleared
              ? `大平行四边形总面积是 ${trapDouble}，选出「1 个梯形」的面积（别忘除以 2！）`
              : `Boss 通关！1 个梯形 = (${prob.topBase} + ${prob.base}) × ${prob.height} ÷ 2 = ${trapArea}！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    const ids: number[] = [];
    if (level === 1) {
      mathVoice.speak('看老师演一遍！先沿高剪下左边小三角，再平移到右边拼成一个标准长方形！', true);
      ids.push(
        window.setTimeout(() => {
          setCutDone(true);
          mathSfx.playSlice();
        }, 900)
      );
      [0.25, 0.5, 0.75, 1].forEach((p, idx) => {
        ids.push(
          window.setTimeout(() => {
            setSlideProg(p);
            if (p === 1) mathSfx.playSnap();
          }, 1600 + idx * 320)
        );
      });
      ids.push(
        window.setTimeout(() => {
          setCutDone(false);
          setSlideProg(0);
          setDemoRunning(false);
          mathVoice.speak('轮到你啦！先点下面红橙色剪刀按钮吧！', true);
        }, 4200)
      );
    } else {
      mathVoice.speak(
        `看老师演一遍！先复制一个完全一样的${level === 2 ? '三角形' : '梯形'}，再旋转 180 度拼成大平行四边形！`,
        true
      );
      ids.push(
        window.setTimeout(() => {
          setCloned(true);
          mathSfx.playPop();
        }, 900)
      );
      [45, 90, 135, 180].forEach((deg, idx) => {
        ids.push(
          window.setTimeout(() => {
            setRotDeg(deg);
            if (deg === 180) mathSfx.playSnap();
          }, 1600 + idx * 350)
        );
      });
      ids.push(
        window.setTimeout(() => {
          setCloned(false);
          setRotDeg(0);
          setDemoRunning(false);
          mathVoice.speak('看懂了吗？现在轮到你亲手复制并旋转拼接！', true);
        }, 4400)
      );
    }
    demoTimers.current = ids;
  };

  // 60fps Canvas Render Loop
  useEffect(() => {
    let raf = 0;
    const render = (now: number) => {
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

      ctx.strokeStyle = 'rgba(56,189,248,0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

      if (level === 1) {
        const shearUnits = Math.max(1.6, prob.base * 0.32);
        const unit = Math.min((W - 88) / (prob.base + shearUnits + 0.6), (H - 76) / (prob.height + 0.6), 34);
        const baseW = prob.base * unit;
        const hPx = prob.height * unit;
        const shear = shearUnits * unit;
        const startX = (W - (baseW + shear)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        if (cutDone && slideProg < 0.98) {
          ctx.save();
          ctx.strokeStyle = `rgba(52,211,153,${0.4 + 0.45 * pulse})`;
          ctx.fillStyle = `rgba(52,211,153,${0.08 + 0.06 * pulse})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(startX + baseW, bottomY);
          ctx.lineTo(startX + baseW + shear, topY);
          ctx.lineTo(startX + baseW + shear, bottomY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#34D399';
          ctx.font = '700 11.5px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('拼到这里', startX + baseW + shear * 0.62, bottomY - hPx * 0.3);
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = slideProg >= 0.98 ? 'rgba(16,185,129,0.28)' : 'rgba(14,165,233,0.26)';
        ctx.strokeStyle = slideProg >= 0.98 ? '#34D399' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(startX + shear, topY);
        ctx.lineTo(startX + shear + baseW, topY);
        ctx.lineTo(startX + baseW, bottomY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const shiftX = cutDone ? slideProg * baseW : 0;
        const liftY = cutDone && slideProg > 0.02 && slideProg < 0.98 ? -Math.sin(slideProg * Math.PI) * 14 : 0;
        ctx.save();
        ctx.translate(shiftX, liftY);
        ctx.fillStyle =
          slideProg >= 0.98 ? 'rgba(16,185,129,0.34)' : cutDone ? 'rgba(251,191,36,0.35)' : 'rgba(14,165,233,0.26)';
        ctx.strokeStyle = slideProg >= 0.98 ? '#34D399' : cutDone ? '#FBBF24' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(startX, bottomY);
        ctx.lineTo(startX + shear, topY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (cutDone && slideProg < 0.98) {
          ctx.fillStyle = '#FDE047';
          ctx.font = '800 12px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👆拖我', startX + shear * 0.62, bottomY - hPx * 0.3);
        }
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#FF4D6D';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(startX + shear, topY);
        ctx.lineTo(startX + shear, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FF4D6D';
        ctx.font = '700 12.5px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`高 = ${prob.height}`, startX + shear + 6, (topY + bottomY) / 2);
        ctx.restore();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          slideProg >= 0.98 ? `长 = 原底 = ${prob.base}（长方形！）` : `底 = ${prob.base}`,
          startX + shear + baseW / 2 - (slideProg >= 0.98 ? 0 : shear / 2),
          bottomY + 20
        );
      } else if (level === 2) {
        const unit = Math.min((W - 90) / (prob.base + 3), (H - 76) / (prob.height + 0.8), 28);
        const baseW = prob.base * unit;
        const hPx = prob.height * unit;
        const apexOff = prob.base * 0.28 * unit;
        const baseX = (W - (baseW + 2 * unit)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        const A = { x: baseX, y: bottomY };
        const B = { x: baseX + baseW, y: bottomY };
        const C = { x: baseX + apexOff, y: topY };
        const midX = (B.x + C.x) / 2;
        const midY = (B.y + C.y) / 2;

        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(A.x, A.y);
        ctx.lineTo(B.x, B.y);
        ctx.lineTo(C.x, C.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(C.x, C.y);
        ctx.lineTo(C.x, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`高 = ${prob.height}`, C.x + 6, (topY + bottomY) / 2);

        if (cloned) {
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate((rotDeg * Math.PI) / 180);
          ctx.translate(-midX, -midY);
          ctx.fillStyle = rotDeg >= 178 ? 'rgba(52,211,153,0.32)' : 'rgba(255,77,109,0.28)';
          ctx.strokeStyle = rotDeg >= 178 ? '#34D399' : '#FF4D6D';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.lineTo(C.x, C.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(midX, midY, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '800 13px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`底 = ${prob.base}`, (A.x + B.x) / 2, bottomY + 20);
      } else {
        const unit = Math.min((W - 84) / (prob.base + prob.topBase + 1.5), (H - 76) / (prob.height + 0.8), 26);
        const topW = prob.topBase * unit;
        const botW = prob.base * unit;
        const hPx = prob.height * unit;
        const leftIndent = Math.max(0.8, (prob.base - prob.topBase) * 0.4) * unit;
        const startX = (W - (botW + topW)) / 2;
        const bottomY = (H + hPx) / 2 + 4;
        const topY = bottomY - hPx;

        const P0 = { x: startX, y: bottomY };
        const P1 = { x: startX + botW, y: bottomY };
        const P2 = { x: startX + leftIndent + topW, y: topY };
        const P3 = { x: startX + leftIndent, y: topY };
        const midX = (P1.x + P2.x) / 2;
        const midY = (P1.y + P2.y) / 2;

        ctx.fillStyle = 'rgba(56,189,248,0.28)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(P0.x, P0.y);
        ctx.lineTo(P1.x, P1.y);
        ctx.lineTo(P2.x, P2.y);
        ctx.lineTo(P3.x, P3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(P3.x, P3.y);
        ctx.lineTo(P3.x, bottomY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`高=${prob.height}`, P3.x + 5, (topY + bottomY) / 2);

        if (cloned) {
          ctx.save();
          ctx.translate(midX, midY);
          ctx.rotate((rotDeg * Math.PI) / 180);
          ctx.translate(-midX, -midY);
          ctx.fillStyle = rotDeg >= 178 ? 'rgba(52,211,153,0.30)' : 'rgba(255,77,109,0.28)';
          ctx.strokeStyle = rotDeg >= 178 ? '#34D399' : '#FF4D6D';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(P0.x, P0.y);
          ctx.lineTo(P1.x, P1.y);
          ctx.lineTo(P2.x, P2.y);
          ctx.lineTo(P3.x, P3.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(midX, midY, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#38BDF8';
        ctx.font = '700 12px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`上底=${prob.topBase}`, (P2.x + P3.x) / 2, topY - 8);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(
          rotDeg >= 178 ? `总底 = ${prob.base} + ${prob.topBase} = ${prob.base + prob.topBase}` : `下底 = ${prob.base}`,
          rotDeg >= 178 ? startX + (botW + topW) / 2 : (P0.x + P1.x) / 2,
          bottomY + 20
        );
      }

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [level, prob, cutDone, slideProg, cloned, rotDeg]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (level !== 1 || !cutDone || cleared || demoRunning) return;
    draggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartProgRef.current = slideProg;
    e.currentTarget.setPointerCapture(e.pointerId);
    mathSfx.playPop();
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current || level !== 1) return;
    const dx = e.clientX - dragStartXRef.current;
    const next = Math.max(0, Math.min(1, dragStartProgRef.current + dx / 180));
    setSlideProg(next > 0.92 ? 1 : next);
  };
  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleBossPick = (ans: number) => {
    if (cleared || demoRunning) return;
    setBossPicked(ans);
    if (ans === trapArea) {
      setCleared(true);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `梯形面积 = (${prob.topBase} + ${prob.base}) × ${prob.height} ÷ 2 = ${trapDouble} ÷ 2 = ${trapArea}`,
        praiseText: '太厉害了！没掉进“忘记除以 2”的陷阱，你已彻底打通小学三大面积推导！',
        stars: 3,
      });
    } else if (ans === trapDouble) {
      mathSfx.playWarn();
      setWarnText(`${trapDouble} 是「两个梯形」拼成的大平行四边形面积！1 个梯形记得要除以 2 哦！`);
    } else {
      mathSfx.playWarn();
      setWarnText(`再算一遍：(${prob.topBase} + ${prob.base}) × ${prob.height} ÷ 2 等于多少？`);
    }
  };

  const applyCustom = () => {
    const base = Math.max(4, Math.min(14, Math.round(cBase)));
    const height = Math.max(3, Math.min(9, Math.round(cHeight)));
    const topBase = Math.max(2, Math.min(base - 2, Math.round(cTop)));
    setCustomOpen(false);
    resetInteraction({ base, height, topBase });
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <CoachGuideBar
        stepNumber={currentStep}
        totalSteps={totalSteps}
        instruction={instruction}
        demoRunning={demoRunning}
        onWatchDemo={handleWatchDemo}
        onNewProblem={() => resetInteraction(randomAreaProblem(level, prob))}
        customOpen={customOpen}
        onToggleCustom={() => {
          setCBase(prob.base);
          setCHeight(prob.height);
          setCTop(prob.topBase);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {level === 3 && (
              <>
                <span className="text-slate-300 font-bold">上底</span>
                <input type="number" min={2} max={10} value={cTop} onChange={(e) => setCTop(Number(e.target.value))} className="w-12 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300" />
              </>
            )}
            <span className="text-slate-300 font-bold">{level === 3 ? '下底' : '底'}</span>
            <input type="number" min={4} max={14} value={cBase} onChange={(e) => setCBase(Number(e.target.value))} className="w-12 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-white" />
            <span className="text-slate-300 font-bold">高</span>
            <input type="number" min={3} max={9} value={cHeight} onChange={(e) => setCHeight(Number(e.target.value))} className="w-12 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-amber-300" />
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成图形
            </button>
          </div>
        }
      />

      {/* Live Formula Bar */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5 text-center">
        <div className="text-[17px] sm:text-[21px] font-black text-white">
          {level === 1 &&
            (slideProg >= 0.98 ? (
              <span>
                <span className="text-emerald-400">长方形面积</span> = <span className="text-sky-300">底 {prob.base}</span> ×{' '}
                <span className="text-rose-400">高 {prob.height}</span> = <span className="text-amber-300">{paraArea}</span>
              </span>
            ) : (
              <span>
                平行四边形：<span className="text-sky-300">底 {prob.base}</span> · <span className="text-rose-400">高 {prob.height}</span>
              </span>
            ))}
          {level === 2 &&
            (rotDeg >= 178 ? (
              <span>
                <span className="text-sky-300">1个三角形</span> = ({prob.base} × {prob.height}) <span className="text-rose-400">÷ 2</span> ={' '}
                <span className="text-amber-300">{triArea}</span>
              </span>
            ) : (
              <span>
                三角形：<span className="text-sky-300">底 {prob.base}</span> · <span className="text-amber-300">高 {prob.height}</span>
              </span>
            ))}
          {level === 3 &&
            (rotDeg >= 178 ? (
              <span>
                <span className="text-emerald-300">2个梯形</span> = ({prob.topBase}+{prob.base})×{prob.height} = {trapDouble} →{' '}
                <span className="text-amber-300">1个 = {cleared ? trapArea : '?'}</span>
              </span>
            ) : (
              <span>
                梯形：上底 {prob.topBase} · 下底 {prob.base} · 高 {prob.height}
              </span>
            ))}
        </div>
      </div>

      {/* 60fps Interactive Canvas Stage */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[230px] sm:h-[260px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${level === 1 && cutDone ? 'cursor-grab active:cursor-grabbing' : ''}`}
        />
        <button
          type="button"
          onClick={() => resetInteraction()}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置
        </button>
      </div>

      {/* Hands-On Controls */}
      <div className="rounded-2xl bg-slate-800/80 border-2 border-amber-400/50 p-3.5 space-y-3">
        {level === 1 ? (
          !cutDone ? (
            <button
              type="button"
              disabled={demoRunning}
              onClick={() => {
                setCutDone(true);
                mathSfx.playSlice();
              }}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg ring-2 ring-amber-300 animate-pulse active:scale-95"
            >
              <Scissors className="w-4 h-4" />
              👆 第 1 步：沿着红线「咔嚓」剪开！
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-amber-300 shrink-0">👉 向右平移：</span>
              <input
                type="range"
                min={0}
                max={100}
                disabled={demoRunning}
                value={Math.round(slideProg * 100)}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100;
                  setSlideProg(v > 0.95 ? 1 : v);
                }}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[12px] font-bold text-slate-300 shrink-0">
                {slideProg >= 0.98 ? '已磁吸 ✓' : `${Math.round(slideProg * 100)}%`}
              </span>
            </div>
          )
        ) : !cloned ? (
          <button
            type="button"
            disabled={demoRunning}
            onClick={() => {
              setCloned(true);
              mathSfx.playPop();
            }}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-extrabold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg ring-2 ring-amber-300 animate-pulse active:scale-95"
          >
            <Copy className="w-4 h-4" />
            👆 第 1 步：复制一个相同的{level === 2 ? '三角形' : '梯形'}！
          </button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-bold text-emerald-300 shrink-0">👉 旋转拼合：</span>
              <input
                type="range"
                min={0}
                max={180}
                step={2}
                disabled={demoRunning}
                value={rotDeg}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  setRotDeg(deg >= 174 ? 180 : deg);
                }}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[13px] font-black text-amber-300 shrink-0 min-w-[46px] text-right">{rotDeg}°</span>
            </div>

            {level === 3 && rotDeg >= 178 && !cleared && !demoRunning && (
              <div className="space-y-2 pt-1 border-t border-white/10">
                <div className="text-center text-[13px] font-bold text-amber-300">
                  <Sparkles className="w-4 h-4 inline mr-1" />
                  大平行四边形面积是 {trapDouble}，选出「1 个梯形」的面积：
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {bossOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleBossPick(opt)}
                      className={`h-11 rounded-xl font-black text-[17px] active:scale-95 border ${
                        bossPicked === opt && opt !== trapArea
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          ⚠️ {warnText}
        </div>
      )}
    </div>
  );
};
