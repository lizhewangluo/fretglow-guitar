import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Lock,
  CheckCircle2,
  Award,
  Video,
  Volume2,
  VolumeX,
  ArrowRight,
  Bookmark,
  Sparkles,
} from 'lucide-react';
import { getMathGameById, MATH_GAME_CATALOG } from '../catalog';
import {
  fetchCloudBrandConfig,
  loadLocalBrandConfig,
  loadProgress,
  saveProgress,
} from '../mathBrandStore';
import { mathSfx } from '../soundFx';
import { TenBlocksEngine } from '../engines/TenBlocksEngine';
import { ChocoDistEngine } from '../engines/ChocoDistEngine';
import { PizzaFractionEngine } from '../engines/PizzaFractionEngine';
import { AreaScissorsEngine } from '../engines/AreaScissorsEngine';
import { BalanceEquationEngine } from '../engines/BalanceEquationEngine';
import { GearClockEngine } from '../engines/GearClockEngine';
import { ChickenFarmEngine } from '../engines/ChickenFarmEngine';
import { TrainDispatchEngine } from '../engines/TrainDispatchEngine';
import { CubeFold3DEngine } from '../engines/CubeFold3DEngine';
import { CircleMelonEngine } from '../engines/CircleMelonEngine';
import { UnlockSalesModal } from '../components/UnlockSalesModal';
import { DiagnosticPosterModal } from '../components/DiagnosticPosterModal';
import type { MathBrandConfig, MathProgressState, RecordFrameMode } from '../types';

export const MathGamePlayPage: React.FC = () => {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const game = getMathGameById(gameId);

  const [brand, setBrand] = useState<MathBrandConfig>(() => loadLocalBrandConfig());
  const [progress, setProgress] = useState<MathProgressState>(() => loadProgress());
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [recordMode, setRecordMode] = useState<RecordFrameMode>('off');
  const [muted, setMuted] = useState(() => mathSfx.isMuted());

  const [victoryInfo, setVictoryInfo] = useState<{
    formulaText: string;
    praiseText: string;
  } | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockHint, setUnlockHint] = useState('');
  const [posterOpen, setPosterOpen] = useState(false);

  useEffect(() => {
    setLevel(1);
    setVictoryInfo(null);
    document.title = `${game.title} · ${brand.brandName}`;
  }, [game.id, game.title, brand.brandName]);

  useEffect(() => {
    let alive = true;
    void fetchCloudBrandConfig().then((cfg) => {
      if (alive) setBrand(cfg);
    });
    return () => {
      alive = false;
    };
  }, []);

  const isLevelUnlocked = (lv: 1 | 2 | 3): boolean => {
    if (recordMode !== 'off') return true; // Teacher recording mode unlocks stage cleanly
    if (progress.unlockedAll) return true;
    return lv <= brand.freeLevelCount;
  };

  const handleSelectLevel = (lv: 1 | 2 | 3) => {
    if (!isLevelUnlocked(lv)) {
      mathSfx.playWarn();
      setUnlockHint(`解锁《${game.shortTitle}》第 ${lv} 关 Boss 实战挑战 + 全部 10 大引擎`);
      setUnlockOpen(true);
      return;
    }
    mathSfx.playPop();
    setVictoryInfo(null);
    setLevel(lv);
  };

  const handleLevelComplete = (summary: { formulaText: string; praiseText: string; stars?: number }) => {
    setVictoryInfo({ formulaText: summary.formulaText, praiseText: summary.praiseText });
    const key = `${game.id}:${level}`;
    const prevStars = progress.clearedLevels[key] || 0;
    const nextStars = Math.max(prevStars, summary.stars || 3);
    const next: MathProgressState = {
      ...progress,
      clearedLevels: { ...progress.clearedLevels, [key]: nextStars },
    };
    setProgress(next);
    saveProgress(next);
  };

  const cycleRecordMode = () => {
    mathSfx.playPop();
    setRecordMode((prev) => (prev === 'off' ? '9:16' : prev === '9:16' ? '16:9' : 'off'));
  };

  const handleUnlocked = (code: string) => {
    const next: MathProgressState = { ...progress, unlockedAll: true, unlockedCode: code };
    setProgress(next);
    saveProgress(next);
  };

  const currentLevelMeta = game.levels[level - 1];
  const readyGames = MATH_GAME_CATALOG.filter((g) => g.ready);
  const nextGame =
    readyGames[(readyGames.findIndex((g) => g.id === game.id) + 1) % readyGames.length];

  const renderEngine = () => {
    switch (game.id) {
      case 'ten-blocks':
        return <TenBlocksEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'choco-dist':
        return <ChocoDistEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'pizza-fraction':
        return <PizzaFractionEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'area-scissors':
        return <AreaScissorsEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'balance-equation':
        return <BalanceEquationEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'gear-clock':
        return <GearClockEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'chicken-farm':
        return <ChickenFarmEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'train-dispatch':
        return <TrainDispatchEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'cube-fold-3d':
        return <CubeFold3DEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      case 'circle-melon':
        return <CircleMelonEngine level={level} onLevelComplete={handleLevelComplete} recordMode={recordMode} />;
      default:
        return (
          <div className="rounded-2xl bg-slate-900 border border-white/10 p-8 text-center space-y-2">
            <div className="text-3xl">{game.emoji}</div>
            <div className="text-[16px] font-bold text-white">{game.title}</div>
            <p className="text-[13px] text-slate-400">该引擎将在第 2 批更新中上线，先体验已开放的 5 大旗舰引擎吧！</p>
          </div>
        );
    }
  };

  // Pure Douyin 9:16 / Classroom 16:9 Screen-Recording Container!
  const containerClass =
    recordMode === '9:16'
      ? 'max-w-[400px] mx-auto px-3 pt-4 pb-8 min-h-screen flex flex-col justify-center'
      : recordMode === '16:9'
        ? 'max-w-5xl mx-auto px-5 pt-4 pb-8'
        : 'max-w-3xl mx-auto px-3.5 sm:px-5 pt-4 pb-12';

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      {/* Top Bar (Hidden cleanly during 9:16 / 16:9 pure recording mode except floating exit pill!) */}
      {recordMode === 'off' ? (
        <header className="sticky top-0 z-40 bg-[#0B1120]/90 backdrop-blur-xl border-b border-white/10">
          <div className="max-w-3xl mx-auto px-3.5 sm:px-5 h-13 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/math')}
              className="h-9 px-3 rounded-full bg-white/8 hover:bg-white/15 text-slate-200 text-[13px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              大厅
            </button>

            <div className="min-w-0 text-center">
              <div className="text-[14.5px] font-black text-white truncate">
                {game.emoji} {game.shortTitle}
              </div>
              <div className="text-[10.5px] text-slate-400 truncate">{game.gradeLabel} · {game.topic}</div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={cycleRecordMode}
                title="切换抖音竖屏 / 教室投屏纯净录屏模式"
                className="h-8 px-2.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">录屏模式</span>
              </button>
              <button
                type="button"
                onClick={() => setMuted(mathSfx.toggleMute())}
                aria-label="音效开关"
                className="w-8 h-8 rounded-full bg-white/8 inline-flex items-center justify-center text-slate-300"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>
      ) : (
        <div className="fixed top-2.5 right-2.5 z-50 flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleRecordMode}
            className="h-7 px-3 rounded-full bg-black/60 backdrop-blur border border-white/20 text-white/85 text-[11px] font-bold"
          >
            🎬 {recordMode === '9:16' ? '9:16 竖屏录课中（点切16:9）' : '16:9 投屏中（点退出）'}
          </button>
        </div>
      )}

      <main className={`${containerClass} space-y-4`}>
        {/* Clean Recording Title Stamp when in Record Mode */}
        {recordMode !== 'off' && (
          <div className="text-center space-y-0.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 text-[11.5px] font-bold text-amber-300">
              {brand.logoEmoji} {brand.brandName} · {game.gradeLabel}
            </div>
            <h1 className="text-[20px] font-black text-white">
              {game.emoji} {game.title}
            </h1>
          </div>
        )}

        {/* 3-Level Progressive Selector Bar */}
        <div className="grid grid-cols-3 gap-2">
          {game.levels.map((lv) => {
            const active = level === lv.level;
            const locked = !isLevelUnlocked(lv.level);
            const cleared = (progress.clearedLevels[`${game.id}:${lv.level}`] || 0) > 0;
            return (
              <button
                key={lv.level}
                type="button"
                onClick={() => handleSelectLevel(lv.level)}
                className={`rounded-2xl px-2.5 py-2 text-left border transition-all active:scale-95 ${
                  active
                    ? 'bg-gradient-to-br from-indigo-500/30 to-sky-500/20 border-sky-400 shadow'
                    : locked
                      ? 'bg-slate-900/60 border-white/8 opacity-80'
                      : 'bg-slate-900/80 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <span className={active ? 'text-sky-300' : 'text-slate-400'}>{lv.badge}</span>
                  {locked ? (
                    <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : cleared ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : null}
                </div>
                <div className="text-[12px] sm:text-[13px] font-extrabold text-white truncate mt-0.5">
                  {lv.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Mission Brief Strip */}
        <div className="rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="text-[12.5px] sm:text-[13px] text-slate-200 font-semibold">
            🎯 本关任务：{currentLevelMeta.goalText}
          </div>
        </div>

        {/* Main 60fps Physical Interactive Stage */}
        <section className="rounded-3xl bg-slate-900/60 border border-white/12 p-3.5 sm:p-5 shadow-2xl">
          {renderEngine()}
        </section>

        {/* Victory Celebration Card (Hidden clutter in 9:16 recording unless user wants clean formula!) */}
        {victoryInfo && (
          <section className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-teal-500/15 to-sky-500/20 border-2 border-emerald-400/60 p-4 sm:p-5 space-y-3 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[14px] font-black text-emerald-300">
                  <Sparkles className="w-4 h-4" />
                  ⭐⭐⭐ 闯关成功！孩子亲手搞懂了！
                </div>
                <div className="text-[13.5px] font-bold text-white">{victoryInfo.praiseText}</div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/60 border border-white/10 px-3.5 py-2 text-[13.5px] font-mono font-bold text-amber-300 text-center">
              {victoryInfo.formulaText}
            </div>

            {recordMode === 'off' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {level < 3 ? (
                  <button
                    type="button"
                    onClick={() => handleSelectLevel((level + 1) as 2 | 3)}
                    className="flex-1 h-11 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    {!isLevelUnlocked((level + 1) as 2 | 3) ? (
                      <>
                        <Lock className="w-4 h-4" /> 解锁第 {level + 1} 关 Boss 挑战
                      </>
                    ) : (
                      <>
                        进入第 {level + 1} 关 <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/math/play/${nextGame.id}`)}
                    className="flex-1 h-11 px-4 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 text-white font-black text-[13.5px] inline-flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    挑战下一套：{nextGame.emoji} {nextGame.shortTitle}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPosterOpen(true)}
                  className="h-11 px-4 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <Award className="w-4 h-4 text-amber-300" />
                  生成诊断海报
                </button>
              </div>
            )}
          </section>
        )}

        {/* Mnemonic & Teacher Conversion Footer (Hidden in pure recording mode!) */}
        {recordMode === 'off' && (
          <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-[12.5px] text-slate-300">
              <Bookmark className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-sky-300 mr-1">秒记口诀：</span>
                {game.mnemonic}
              </div>
            </div>
            {!progress.unlockedAll && (
              <button
                type="button"
                onClick={() => {
                  setUnlockHint(`获取 ${brand.teacherName} 1–6 年级全套 30 关交互课件解锁码`);
                  setUnlockOpen(true);
                }}
                className="h-8 px-3.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[12px] font-bold shrink-0 active:scale-95"
              >
                🔓 领全套解锁码
              </button>
            )}
          </div>
        )}
      </main>

      <UnlockSalesModal
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        brand={brand}
        progress={progress}
        triggerHint={unlockHint}
        onUnlocked={handleUnlocked}
      />

      <DiagnosticPosterModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        brand={brand}
        progress={progress}
        onUpdateProfile={(studentName, studentGrade) => {
          const next = { ...progress, studentName, studentGrade };
          setProgress(next);
          saveProgress(next);
        }}
        onOpenUnlock={() => setUnlockOpen(true)}
      />
    </div>
  );
};
