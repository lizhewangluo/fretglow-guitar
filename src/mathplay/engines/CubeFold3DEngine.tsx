import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Droplets } from 'lucide-react';
import { CoachGuideBar } from '../components/CoachGuideBar';
import { mathSfx } from '../soundFx';
import { mathVoice } from '../voiceCoach';
import type { GameEngineProps } from '../types';

type Vec3 = [number, number, number];

function rotX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
function rotY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}
function rotateAroundAxisX(p: Vec3, pivotY: number, pivotZ: number, a: number): Vec3 {
  const shifted: Vec3 = [p[0], p[1] - pivotY, p[2] - pivotZ];
  const r = rotX(shifted, a);
  return [r[0], r[1] + pivotY, r[2] + pivotZ];
}
function rotateAroundAxisY(p: Vec3, pivotX: number, pivotZ: number, a: number): Vec3 {
  const shifted: Vec3 = [p[0] - pivotX, p[1], p[2] - pivotZ];
  const r = rotY(shifted, a);
  return [r[0] + pivotX, r[1], r[2] + pivotZ];
}

function unitSquare(cx: number, cy: number): Vec3[] {
  return [
    [cx - 0.5, cy - 0.5, 0],
    [cx + 0.5, cy - 0.5, 0],
    [cx + 0.5, cy + 0.5, 0],
    [cx - 0.5, cy + 0.5, 0],
  ];
}

interface Face3D {
  num: number;
  color: string;
  verts: Vec3[];
}

const OPP_141: Record<number, number> = { 1: 6, 6: 1, 2: 4, 4: 2, 3: 5, 5: 3 };
const OPP_231: Record<number, number> = { 2: 5, 5: 2, 1: 4, 4: 1, 3: 6, 6: 3 };

function buildNetFaces(is231: boolean, foldRad: number, highlightFace: number): Face3D[] {
  const f = foldRad;
  const col = (num: number, def: string) => (num === highlightFace ? '#FB7185' : def);
  if (!is231) {
    const face3 = unitSquare(0, 0);
    const face2 = unitSquare(-1, 0).map((p) => rotateAroundAxisY(p, -0.5, 0, f));
    const face4 = unitSquare(1, 0).map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face5 = unitSquare(2, 0)
      .map((p) => rotateAroundAxisY(p, 1.5, 0, -f))
      .map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face1 = unitSquare(0, -1).map((p) => rotateAroundAxisX(p, -0.5, 0, -f));
    const face6 = unitSquare(0, 1).map((p) => rotateAroundAxisX(p, 0.5, 0, f));
    return [
      { num: 1, color: col(1, '#38BDF8'), verts: face1 },
      { num: 2, color: col(2, '#818CF8'), verts: face2 },
      { num: 3, color: col(3, '#A78BFA'), verts: face3 },
      { num: 4, color: col(4, '#34D399'), verts: face4 },
      { num: 5, color: col(5, '#FBBF24'), verts: face5 },
      { num: 6, color: col(6, '#F97316'), verts: face6 },
    ];
  } else {
    const face3 = unitSquare(0, 0);
    const face2 = unitSquare(0, -1).map((p) => rotateAroundAxisX(p, -0.5, 0, -f));
    const face1 = unitSquare(-1, -1)
      .map((p) => rotateAroundAxisY(p, -0.5, 0, f))
      .map((p) => rotateAroundAxisX(p, -0.5, 0, -f));
    const face4 = unitSquare(1, 0).map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face6 = unitSquare(2, 0)
      .map((p) => rotateAroundAxisY(p, 1.5, 0, -f))
      .map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face5 = unitSquare(0, 1).map((p) => rotateAroundAxisX(p, 0.5, 0, f));
    return [
      { num: 1, color: col(1, '#38BDF8'), verts: face1 },
      { num: 2, color: col(2, '#818CF8'), verts: face2 },
      { num: 3, color: col(3, '#A78BFA'), verts: face3 },
      { num: 4, color: col(4, '#34D399'), verts: face4 },
      { num: 5, color: col(5, '#F97316'), verts: face5 },
      { num: 6, color: col(6, '#FBBF24'), verts: face6 },
    ];
  }
}

interface CubeProblem {
  askFace: number; // 1..6 (for L1/L2)
  cylVol: number; // multiple of 3 (for L3)
}

export const CubeFold3DEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete, onProblemReset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [prob, setProb] = useState<CubeProblem>({ askFace: level === 2 ? 2 : 1, cylVol: 30 });
  const [foldPct, setFoldPct] = useState(0);
  const [pickedFace, setPickedFace] = useState<number | null>(null);
  const orbitRef = useRef({ yaw: -0.45, pitch: 0.55, dragging: false, lx: 0, ly: 0 });

  const [pourCount, setPourCount] = useState(0);
  const [pouring, setPouring] = useState(false);
  const pourProgRef = useRef(0);
  const waterLevelRef = useRef(0);

  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cFace, setCFace] = useState(1);
  const [cVol, setCVol] = useState(30);

  const demoTimers = useRef<number[]>([]);
  const clearDemoTimers = () => {
    demoTimers.current.forEach((id) => window.clearTimeout(id));
    demoTimers.current = [];
  };

  const foldRef = useRef(foldPct);
  foldRef.current = foldPct;
  const askFaceRef = useRef(prob.askFace);
  askFaceRef.current = prob.askFace;
  const pourCountRef = useRef(pourCount);
  pourCountRef.current = pourCount;
  const pouringRef = useRef(pouring);
  pouringRef.current = pouring;

  const resetInteraction = (nextProb?: CubeProblem) => {
    clearDemoTimers();
    setDemoRunning(false);
    if (nextProb) setProb(nextProb);
    setFoldPct(0);
    setPickedFace(null);
    setPourCount(0);
    setPouring(false);
    pourProgRef.current = 0;
    waterLevelRef.current = 0;
    orbitRef.current = { yaw: -0.42, pitch: 0.58, dragging: false, lx: 0, ly: 0 };
    setWarnText(null);
    setCleared(false);
    onProblemReset?.();
  };

  useEffect(() => {
    resetInteraction({ askFace: level === 2 ? 2 : 1, cylVol: 30 });
    return () => clearDemoTimers();
  }, [level]);

  const oppMap = level === 2 ? OPP_231 : OPP_141;
  const targetOpposite = oppMap[prob.askFace] || 6;
  const distractors = [1, 2, 3, 4, 5, 6].filter((n) => n !== prob.askFace && n !== targetOpposite);
  const faceOptions = [targetOpposite, distractors[0], distractors[2]].sort((a, b) => a - b);

  const currentStep = level < 3 ? (foldPct >= 95 ? 2 : 1) : pourCount >= 3 ? 2 : 1;
  const instruction =
    level < 3
      ? foldPct < 95
        ? `把下面「📦 折叠成 3D」滑块拉到 100%，亲眼看平面纸片折成立方体，找出「${prob.askFace} 号红面」的对面！`
        : `盒子折好啦！手指可以划动画布 360° 转动观察，选出在「${prob.askFace} 号红面」正对面的编号！`
      : pourCount < 3
        ? `连点下方蓝紫色按钮「💧 倒入圆锥水」（已倒 ${pourCount}/3 杯），亲眼测出倒几杯刚好装满 ${prob.cylVol}ml 的圆柱！`
        : `3 杯刚好装满！所以圆锥体积 = ${prob.cylVol} ÷ 3 = ${prob.cylVol / 3} ml！`;

  const handleWatchDemo = () => {
    resetInteraction();
    setDemoRunning(true);
    const ids: number[] = [];
    if (level < 3) {
      mathVoice.speak(`看老师演一遍！拖动滑块把展开图折成 3D 正方体，转一圈就能一眼看清 ${prob.askFace} 号面的对面是 ${targetOpposite} 号面！`, true);
      [25, 50, 75, 100].forEach((p, idx) => {
        ids.push(
          window.setTimeout(() => {
            setFoldPct(p);
            if (p === 100) mathSfx.playSnap();
          }, 600 + idx * 360)
        );
      });
      ids.push(
        window.setTimeout(() => {
          orbitRef.current.yaw += 1.4;
        }, 2300)
      );
      ids.push(
        window.setTimeout(() => {
          setFoldPct(0);
          orbitRef.current.yaw = -0.42;
          setDemoRunning(false);
          mathVoice.speak('轮到你拉滑块折成 3D 纸盒啦！', true);
        }, 4300)
      );
    } else {
      mathVoice.speak('看老师演一遍！把等底等高的圆锥装满水，连续倒 3 次刚好把圆柱装满！', true);
      [1, 2, 3].forEach((cnt, idx) => {
        ids.push(
          window.setTimeout(() => {
            setPouring(true);
            pourProgRef.current = 0;
            setPourCount(cnt);
            mathSfx.playChime();
          }, 700 + idx * 1000)
        );
      });
      ids.push(
        window.setTimeout(() => {
          setPourCount(0);
          waterLevelRef.current = 0;
          setDemoRunning(false);
          mathVoice.speak('轮到你亲手倒水验证啦！', true);
        }, 4500)
      );
    }
    demoTimers.current = ids;
  };

  const handleNewRandom = () => {
    if (level < 3) {
      const others = [1, 2, 3, 4, 5, 6].filter((n) => n !== prob.askFace);
      const nextFace = others[Math.floor(Math.random() * others.length)];
      resetInteraction({ ...prob, askFace: nextFace });
    } else {
      const vols = [15, 18, 24, 30, 36, 45, 60].filter((v) => v !== prob.cylVol);
      resetInteraction({ ...prob, cylVol: vols[Math.floor(Math.random() * vols.length)] });
    }
  };

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 240;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (level === 1 || level === 2) {
        const foldRad = (foldRef.current / 100) * (Math.PI / 2);
        const faces = buildNetFaces(level === 2, foldRad, askFaceRef.current);
        const { yaw, pitch } = orbitRef.current;

        const zCenter = -0.5 * (foldRef.current / 100);
        const scale = Math.min(W, H) * (foldRef.current > 50 ? 0.29 : 0.21);
        const fov = 5.4;

        const projected = faces.map((fc) => {
          const pts3 = fc.verts.map((v) => {
            const shifted: Vec3 = [
              v[0] - (level === 2 ? 0.35 : 0.25) * (1 - foldRef.current / 100),
              v[1],
              v[2] + zCenter,
            ];
            const ry = rotY(shifted, yaw);
            return rotX(ry, pitch);
          });
          const avgZ = pts3.reduce((s, p) => s + p[2], 0) / 4;
          const pts2 = pts3.map((p) => {
            const persp = fov / (fov - p[2]);
            return [W / 2 + p[0] * scale * persp, H / 2 + p[1] * scale * persp] as [number, number];
          });
          const cx = pts2.reduce((s, p) => s + p[0], 0) / 4;
          const cy = pts2.reduce((s, p) => s + p[1], 0) / 4;
          return { ...fc, avgZ, pts2, cx, cy };
        });

        projected.sort((a, b) => a.avgZ - b.avgZ);

        projected.forEach((fc) => {
          ctx.beginPath();
          ctx.moveTo(fc.pts2[0][0], fc.pts2[0][1]);
          for (let i = 1; i < 4; i++) ctx.lineTo(fc.pts2[i][0], fc.pts2[i][1]);
          ctx.closePath();
          ctx.fillStyle = `${fc.color}CC`;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#0F172A';
          ctx.font = '900 18px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(fc.num), fc.cx, fc.cy);
        });
      } else {
        const targetWater = pourCountRef.current / 3;
        waterLevelRef.current += (targetWater - waterLevelRef.current) * 0.08;
        if (pouringRef.current) {
          pourProgRef.current = Math.min(1, pourProgRef.current + 0.045);
          if (pourProgRef.current >= 1) {
            pouringRef.current = false;
            setPouring(false);
          }
        } else {
          pourProgRef.current *= 0.85;
        }

        const cylW = Math.min(96, W * 0.26);
        const cylH = Math.min(136, H * 0.58);
        const cylX = W * 0.66;
        const cylBot = H * 0.84;
        const cylTop = cylBot - cylH;
        const coneX = W * 0.28;
        const coneTilt = pourProgRef.current * 0.95;

        ctx.strokeStyle = 'rgba(251,191,36,0.35)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(coneX - cylW * 0.6, cylTop);
        ctx.lineTo(cylX + cylW * 0.6, cylTop);
        ctx.moveTo(coneX - cylW * 0.6, cylBot);
        ctx.lineTo(cylX + cylW * 0.6, cylBot);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#FBBF24';
        ctx.font = '700 11.5px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`等底等高（圆柱容积 ${prob.cylVol} ml）`, W / 2, cylTop - 14);

        if (pourProgRef.current > 0.25) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(coneX + cylW * 0.35, cylTop + 14);
          ctx.quadraticCurveTo((coneX + cylX) / 2, cylTop - 22, cylX, cylBot - waterLevelRef.current * cylH);
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(coneX, cylTop + cylH * 0.45);
        ctx.rotate(coneTilt);
        ctx.fillStyle = pourCountRef.current < 3 ? 'rgba(56,189,248,0.45)' : 'rgba(56,189,248,0.12)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-cylW / 2, -cylH * 0.45);
        ctx.lineTo(cylW / 2, -cylH * 0.45);
        ctx.lineTo(0, cylH * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const fillH = waterLevelRef.current * cylH;
        if (fillH > 1) {
          ctx.fillStyle = 'rgba(56,189,248,0.52)';
          ctx.fillRect(cylX - cylW / 2, cylBot - fillH, cylW, fillH);
        }
        [1 / 3, 2 / 3].forEach((frac, idx) => {
          const ty = cylBot - frac * cylH;
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(cylX - cylW / 2, ty);
          ctx.lineTo(cylX + cylW / 2, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = '700 11px -apple-system,sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`${idx + 1}/3`, cylX + cylW / 2 + 6, ty + 4);
        });

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cylX - cylW / 2, cylTop, cylW, cylH);
        ctx.fillStyle = '#34D399';
        ctx.font = '800 12.5px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`圆柱已装 ${pourCountRef.current}/3`, cylX, cylBot + 20);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(`圆锥杯 (${prob.cylVol / 3}ml)`, coneX, cylBot + 20);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [level, prob.cylVol]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (level === 3 || demoRunning) return;
    orbitRef.current.dragging = true;
    orbitRef.current.lx = e.clientX;
    orbitRef.current.ly = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!orbitRef.current.dragging) return;
    const dx = e.clientX - orbitRef.current.lx;
    const dy = e.clientY - orbitRef.current.ly;
    orbitRef.current.lx = e.clientX;
    orbitRef.current.ly = e.clientY;
    orbitRef.current.yaw += dx * 0.012;
    orbitRef.current.pitch = Math.max(-1.4, Math.min(1.4, orbitRef.current.pitch + dy * 0.012));
  };
  const handlePointerUp = () => {
    orbitRef.current.dragging = false;
  };

  const handlePickFace = (num: number) => {
    if (cleared || demoRunning) return;
    setPickedFace(num);
    if (num === targetOpposite) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText: `${level === 2 ? '2-3-1' : '1-4-1'} 展开图：${prob.askFace} 号面 ↔ ${targetOpposite} 号面相对！`,
        praiseText: '空间想象大师！亲手折成 3D 纸盒转一圈，再也不怕正方体找对面！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`把展开图滑到 100% 折成盒子，用手指划动转动 3D 盒子看看 ${prob.askFace} 号红面正对面是谁！`);
    }
  };

  const handlePourWater = () => {
    if (pouring || demoRunning || pourCount >= 3) return;
    setPouring(true);
    pourProgRef.current = 0;
    const next = pourCount + 1;
    setPourCount(next);
    mathSfx.playChime();
    if (next === 3) {
      window.setTimeout(() => {
        setCleared(true);
        mathSfx.playVictory();
        onLevelComplete({
          formulaText: `3 杯圆锥装满 ${prob.cylVol}ml 圆柱 → 圆锥体积 = ${prob.cylVol} × 1/3 = ${prob.cylVol / 3} ml`,
          praiseText: '亲手倒满 3 杯刚好装满圆柱！你永远不会忘记圆锥体积公式里的「1/3」啦！',
          stars: 3,
        });
      }, 750);
    }
  };

  const applyCustom = () => {
    setCustomOpen(false);
    if (level < 3) {
      resetInteraction({ ...prob, askFace: Math.max(1, Math.min(6, Math.round(cFace))) });
    } else {
      const v = Math.max(9, Math.min(90, Math.round(cVol / 3) * 3));
      resetInteraction({ ...prob, cylVol: v });
    }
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
          setCFace(prob.askFace);
          setCVol(prob.cylVol);
          setCustomOpen((v) => !v);
        }}
        customPanel={
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {level < 3 ? (
              <>
                <span className="text-slate-300 font-bold">考几号面的对面？</span>
                <input type="number" min={1} max={6} value={cFace} onChange={(e) => setCFace(Number(e.target.value))} className="w-14 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-rose-300" />
              </>
            ) : (
              <>
                <span className="text-slate-300 font-bold">圆柱容积 (ml)</span>
                <input type="number" min={9} max={90} step={3} value={cVol} onChange={(e) => setCVol(Number(e.target.value))} className="w-16 h-8 px-1 rounded-lg bg-slate-800 border border-white/20 text-center font-black text-sky-300" />
              </>
            )}
            <button type="button" onClick={applyCustom} className="h-8 px-3 rounded-lg bg-amber-400 text-slate-950 font-black ml-auto">
              生成
            </button>
          </div>
        }
      />

      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[235px] sm:h-[260px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${level < 3 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        />
        {level < 3 && (
          <div className="absolute top-2.5 left-3 text-[11px] font-bold text-sky-300/90">👆 划动画布 360° 旋转观察</div>
        )}
        <button
          type="button"
          onClick={() => resetInteraction()}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置
        </button>
      </div>

      {level < 3 ? (
        <div
          className={`rounded-2xl bg-slate-800/80 border-2 p-3.5 space-y-3 ${
            foldPct < 95 ? 'border-amber-400/70' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-amber-300 shrink-0">👉 折叠成 3D：</span>
            <input
              type="range"
              min={0}
              max={100}
              disabled={demoRunning}
              value={foldPct}
              onChange={(e) => {
                setFoldPct(Number(e.target.value));
                if (Number(e.target.value) === 100) mathSfx.playSnap();
              }}
              className="flex-1 accent-amber-400 cursor-pointer"
            />
            <span className="text-[13px] font-black text-amber-300 min-w-[44px] text-right">{foldPct}%</span>
          </div>

          <div className="space-y-2 pt-1 border-t border-white/10">
            <div className="text-center text-[13px] font-bold text-slate-200">
              选出与「<span className="text-rose-400">{prob.askFace} 号红面</span>」相对的面：
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {faceOptions.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={demoRunning}
                  onClick={() => handlePickFace(n)}
                  className={`h-11 rounded-xl font-black text-[16px] border active:scale-95 ${
                    pickedFace === n && n !== targetOpposite
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  {n} 号面
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={pouring || demoRunning || pourCount >= 3}
          onClick={handlePourWater}
          className={`w-full h-12 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 text-white font-black text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95 disabled:opacity-50 ${
            pourCount < 3 ? 'ring-2 ring-amber-300 animate-pulse' : ''
          }`}
        >
          <Droplets className="w-4 h-4" />
          {pourCount >= 3
            ? `✅ 第 3 杯刚好装满圆柱！（圆锥 = ${prob.cylVol / 3} ml）`
            : `👆 倒入第 ${pourCount + 1} 杯圆锥水进圆柱（当前 ${pourCount}/3）`}
        </button>
      )}

      {warnText && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-center text-[12.5px] font-semibold text-rose-200">
          💡 {warnText}
        </div>
      )}
    </div>
  );
};
