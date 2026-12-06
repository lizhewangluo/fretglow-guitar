import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Droplets } from 'lucide-react';
import { mathSfx } from '../soundFx';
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

function buildNetFaces(is231: boolean, foldRad: number): Face3D[] {
  const f = foldRad;
  if (!is231) {
    // Textbook 1-4-1 cross net: 3=base, 2=-X, 4=+X, 5=top(attached to 4), 1=-Y, 6=+Y (1 opposite 6!)
    const face3 = unitSquare(0, 0);
    const face2 = unitSquare(-1, 0).map((p) => rotateAroundAxisY(p, -0.5, 0, f));
    const face4 = unitSquare(1, 0).map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face5 = unitSquare(2, 0)
      .map((p) => rotateAroundAxisY(p, 1.5, 0, -f))
      .map((p) => rotateAroundAxisY(p, 0.5, 0, -f));
    const face1 = unitSquare(0, -1).map((p) => rotateAroundAxisX(p, -0.5, 0, -f));
    const face6 = unitSquare(0, 1).map((p) => rotateAroundAxisX(p, 0.5, 0, f));
    return [
      { num: 1, color: '#FB7185', verts: face1 },
      { num: 2, color: '#38BDF8', verts: face2 },
      { num: 3, color: '#A78BFA', verts: face3 },
      { num: 4, color: '#34D399', verts: face4 },
      { num: 5, color: '#FBBF24', verts: face5 },
      { num: 6, color: '#F97316', verts: face6 },
    ];
  } else {
    // Textbook 2-3-1 net: row0=[1(-1,-1), 2(0,-1)], row1=[3(0,0), 4(1,0), 6(2,0)], row2=[5(0,1)] -> 2 opposite 5!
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
      { num: 1, color: '#38BDF8', verts: face1 },
      { num: 2, color: '#FB7185', verts: face2 },
      { num: 3, color: '#A78BFA', verts: face3 },
      { num: 4, color: '#34D399', verts: face4 },
      { num: 5, color: '#F97316', verts: face5 },
      { num: 6, color: '#FBBF24', verts: face6 },
    ];
  }
}

export const CubeFold3DEngine: React.FC<GameEngineProps> = ({ level, onLevelComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Level 1 & 2: 3D folding cube net
  const [foldPct, setFoldPct] = useState(0);
  const [pickedFace, setPickedFace] = useState<number | null>(null);
  const orbitRef = useRef({ yaw: -0.45, pitch: 0.55, dragging: false, lx: 0, ly: 0 });

  // Level 3: Cone pouring into equal-base equal-height Cylinder
  const [pourCount, setPourCount] = useState(0); // 0..3
  const [pouring, setPouring] = useState(false);
  const pourProgRef = useRef(0);
  const waterLevelRef = useRef(0);

  const [warnText, setWarnText] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const foldRef = useRef(foldPct);
  foldRef.current = foldPct;
  const pourCountRef = useRef(pourCount);
  pourCountRef.current = pourCount;
  const pouringRef = useRef(pouring);
  pouringRef.current = pouring;

  useEffect(() => {
    setFoldPct(0);
    setPickedFace(null);
    setPourCount(0);
    setPouring(false);
    pourProgRef.current = 0;
    waterLevelRef.current = 0;
    orbitRef.current = { yaw: -0.42, pitch: 0.58, dragging: false, lx: 0, ly: 0 };
    setWarnText(null);
    setCleared(false);
  }, [level]);

  // 60fps 3D Canvas Loop
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = cv.clientWidth || 360;
      const H = cv.clientHeight || 250;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (level === 1 || level === 2) {
        const foldRad = (foldRef.current / 100) * (Math.PI / 2);
        const faces = buildNetFaces(level === 2, foldRad);
        const { yaw, pitch } = orbitRef.current;

        // Center cube nicely when folded (shift z by -0.5 * foldFrac)
        const zCenter = -0.5 * (foldRef.current / 100);
        const scale = Math.min(W, H) * (foldRef.current > 50 ? 0.29 : 0.21);
        const fov = 5.4;

        const projected = faces.map((fc) => {
          const pts3 = fc.verts.map((v) => {
            const shifted: Vec3 = [v[0] - (level === 2 ? 0.35 : 0.25) * (1 - foldRef.current / 100), v[1], v[2] + zCenter];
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

        // Painter's algorithm sort back-to-front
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
        // Level 3 Boss: Equal-base equal-height Cone pouring water into Cylinder!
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
        const cylH = Math.min(140, H * 0.6);
        const cylX = W * 0.66;
        const cylBot = H * 0.84;
        const cylTop = cylBot - cylH;
        const coneX = W * 0.28;
        const coneTilt = pourProgRef.current * 0.95;

        // Equal height guide dashed lines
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
        ctx.fillText('等底等高（底面和高度完全相同！）', W / 2, cylTop - 16);

        // Pouring blue stream when pouring
        if (pourProgRef.current > 0.25) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(coneX + cylW * 0.35, cylTop + 14);
          ctx.quadraticCurveTo((coneX + cylX) / 2, cylTop - 22, cylX, cylBot - waterLevelRef.current * cylH);
          ctx.stroke();
        }

        // Glass Cone (tilts right when pouring!)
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

        // Cylinder Water Fill (1/3, 2/3, 3/3)
        const fillH = waterLevelRef.current * cylH;
        if (fillH > 1) {
          ctx.fillStyle = 'rgba(56,189,248,0.52)';
          ctx.fillRect(cylX - cylW / 2, cylBot - fillH, cylW, fillH);
        }
        // 1/3 and 2/3 tick marks on Cylinder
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

        // Glass Cylinder Walls
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cylX - cylW / 2, cylTop, cylW, cylH);
        ctx.fillStyle = '#34D399';
        ctx.font = '800 12.5px -apple-system,sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`圆柱已装 ${pourCountRef.current}/3`, cylX, cylBot + 20);
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('圆锥杯', coneX, cylBot + 20);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [level]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (level === 3) return;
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

  const targetOpposite = level === 1 ? 6 : 5;
  const targetFace = level === 1 ? 1 : 2;
  const faceOptions = level === 1 ? [3, 5, 6] : [4, 5, 6];

  const handlePickFace = (num: number) => {
    if (cleared) return;
    setPickedFace(num);
    if (num === targetOpposite) {
      setCleared(true);
      setWarnText(null);
      mathSfx.playVictory();
      onLevelComplete({
        formulaText:
          level === 1
            ? '1-4-1 十字展开图：1 号面 ↔ 6 号面相对（中间隔一个 3 号面！）'
            : '2-3-1 展开图：2 号面 ↔ 5 号面相对（折叠后分别在南北两侧！）',
        praiseText: '空间想象大师！亲手折成 3D 纸盒转一圈，再也不怕正方体找对面！',
        stars: 3,
      });
    } else {
      mathSfx.playWarn();
      setWarnText(`把展开图滑到 100% 折成盒子，用手指转动 3D 盒子看看 ${targetFace} 号面正对面是谁！`);
    }
  };

  const handlePourWater = () => {
    if (pouring || pourCount >= 3) return;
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
          formulaText: '倒满 3 次圆锥水 = 1 个等底等高圆柱 → V圆锥 = 1/3 × S × h',
          praiseText: '亲手倒满 3 杯刚好装满圆柱！你永远不会忘记圆锥体积公式里的「1/3」啦！',
          stars: 3,
        });
      }, 800);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 select-none">
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3 text-center">
        <div className="text-[16px] sm:text-[20px] font-black text-white">
          {level === 1 && '📦 1-4-1 展开图：找出与「1 号红面」相对的面！'}
          {level === 2 && '📦 2-3-1 阶梯展开图：找出与「2 号红面」相对的面！'}
          {level === 3 && '💧 等底等高圆锥倒水进圆柱：几杯刚好装满？'}
        </div>
        <p className="text-[12px] text-slate-400 mt-1">
          {level < 3
            ? '拖动下方「3D 折叠滑块」把纸片折成立方体，还可以直接在画布上划动 360° 旋转盒子！'
            : '点击下方按钮把圆锥里的水一杯杯倒入圆柱，亲眼验证 1/3 体积关系！'}
        </p>
      </div>

      {/* 60fps 3D Canvas */}
      <div className="rounded-2xl bg-[#0D1526] border border-white/10 overflow-hidden h-[245px] sm:h-[275px] relative">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${level < 3 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        />
        {level < 3 && (
          <div className="absolute top-2.5 left-3 text-[11px] font-bold text-sky-300/90">
            👆 划动画布 360° 旋转观察
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setFoldPct(0);
            setPourCount(0);
            waterLevelRef.current = 0;
            orbitRef.current = { yaw: -0.42, pitch: 0.58, dragging: false, lx: 0, ly: 0 };
            setWarnText(null);
            mathSfx.playPop();
          }}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/10 text-white/80 text-[11px] font-semibold inline-flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> 重置
        </button>
      </div>

      {level < 3 ? (
        <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-[12.5px] font-bold text-amber-300 shrink-0">📦 折叠成 3D：</span>
            <input
              type="range"
              min={0}
              max={100}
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
              观察完 3D 纸盒，选出与「{targetFace} 号红面」相对的面：
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {faceOptions.map((n) => (
                <button
                  key={n}
                  type="button"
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
          disabled={pouring || pourCount >= 3}
          onClick={handlePourWater}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 text-white font-black text-[14.5px] inline-flex items-center justify-center gap-2 shadow-lg active:scale-95 disabled:opacity-50"
        >
          <Droplets className="w-4 h-4" />
          {pourCount >= 3
            ? '✅ 第 3 杯刚好装满圆柱！（V圆锥 = 1/3 V圆柱）'
            : `💧 倒入第 ${pourCount + 1} 杯圆锥水进圆柱（当前 ${pourCount}/3）`}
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
