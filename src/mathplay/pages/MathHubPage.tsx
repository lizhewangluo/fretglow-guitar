import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Star,
  Lock,
  Unlock,
  Play,
  Award,
  Settings2,
  Sparkles,
  Volume2,
  VolumeX,
  Clock,
} from 'lucide-react';
import { MATH_GAME_CATALOG } from '../catalog';
import {
  countTotalStars,
  fetchCloudBrandConfig,
  loadLocalBrandConfig,
  loadProgress,
  saveProgress,
} from '../mathBrandStore';
import { mathSfx } from '../soundFx';
import { UnlockSalesModal } from '../components/UnlockSalesModal';
import { DiagnosticPosterModal } from '../components/DiagnosticPosterModal';
import type { GradeFilter, MathBrandConfig, MathProgressState } from '../types';

export const MathHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [brand, setBrand] = useState<MathBrandConfig>(() => loadLocalBrandConfig());
  const [progress, setProgress] = useState<MathProgressState>(() => loadProgress());
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [muted, setMuted] = useState(() => mathSfx.isMuted());

  const [unlockOpen, setUnlockOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);

  useEffect(() => {
    document.title = `${brand.brandName} · 小学数学游戏交互课件`;
  }, [brand.brandName]);

  useEffect(() => {
    let alive = true;
    void fetchCloudBrandConfig().then((cfg) => {
      if (alive) setBrand(cfg);
    });
    return () => {
      alive = false;
    };
  }, []);

  const totalStars = useMemo(() => countTotalStars(progress), [progress]);
  const readyCount = useMemo(() => MATH_GAME_CATALOG.filter((g) => g.ready).length, []);

  const visibleGames = useMemo(() => {
    if (gradeFilter === 'all') return MATH_GAME_CATALOG;
    return MATH_GAME_CATALOG.filter((g) => g.gradeGroup === gradeFilter);
  }, [gradeFilter]);

  const handleUnlocked = (code: string) => {
    const next: MathProgressState = { ...progress, unlockedAll: true, unlockedCode: code };
    setProgress(next);
    saveProgress(next);
  };

  const handleUpdateProfile = (studentName: string, studentGrade: string) => {
    const next: MathProgressState = { ...progress, studentName, studentGrade };
    setProgress(next);
    saveProgress(next);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 pb-14">
      {/* Independent White-Label Sticky Header (Zero Guitar Elements!) */}
      <header className="sticky top-0 z-40 bg-[#0B1120]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-rose-500 inline-flex items-center justify-center text-[17px] shrink-0 shadow">
              {brand.logoEmoji}
            </span>
            <div className="min-w-0">
              <div className="text-[15px] sm:text-[16px] font-black tracking-tight text-white truncate">
                {brand.brandName}
              </div>
              <div className="text-[10.5px] text-slate-400 truncate hidden sm:block">
                {brand.brandSubtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              className="h-8 px-2.5 sm:px-3 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[12px] font-bold inline-flex items-center gap-1 active:scale-95"
            >
              <Star className="w-3.5 h-3.5 fill-amber-300" />
              <span>{totalStars}</span>
              <span className="hidden sm:inline">· 诊断海报</span>
            </button>

            <button
              type="button"
              onClick={() => setUnlockOpen(true)}
              className={`h-8 px-2.5 sm:px-3 rounded-full text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 ${
                progress.unlockedAll
                  ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                  : 'bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow'
              }`}
            >
              {progress.unlockedAll ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{progress.unlockedAll ? '全站已解锁' : '领解锁码'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted(mathSfx.toggleMute())}
              aria-label="音效开关"
              className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 inline-flex items-center justify-center text-slate-300"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/math/admin')}
              title="老师白牌后台"
              aria-label="老师白牌后台"
              className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 inline-flex items-center justify-center text-slate-400 hover:text-white"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3.5 sm:px-5 pt-5 space-y-5">
        {/* Hero Value Proposition Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900/90 via-[#171E3E] to-slate-900 border border-white/12 p-5 sm:p-6">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-400/15 border border-sky-400/30 text-sky-300 text-[11.5px] font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                新加坡 CPA 具象化交互教学 · 1–6 年级 {readyCount}/10 大引擎已开放试玩
              </div>
              <h1 className="text-[22px] sm:text-[28px] font-black leading-tight text-white">
                不背死公式！让孩子亲手
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-rose-400">
                  「切、拼、称、拖」
                </span>
                3 分钟玩懂小学数学
              </h1>
              <p className="text-[13px] text-slate-300 leading-relaxed">
                每套交互课件均含「引导闯关 → 自由实战 → Boss 验证」3 关递进挑战，前 {brand.freeLevelCount} 关免费畅玩，通关立出专属《数感思维诊断海报》！
              </p>
            </div>

            <div className="flex sm:flex-col gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  mathSfx.playPop();
                  navigate('/math/play/pizza-fraction');
                }}
                className="flex-1 sm:flex-none h-11 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[14px] inline-flex items-center justify-center gap-1.5 shadow-[0_6px_24px_rgba(251,191,36,0.35)] active:scale-95"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                立刻免费试玩
              </button>
              <button
                type="button"
                onClick={() => setPosterOpen(true)}
                className="h-11 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Award className="w-4 h-4 text-amber-300" />
                看诊断海报
              </button>
            </div>
          </div>
        </section>

        {/* Grade Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              ['all', '🌟 全部 10 大物理引擎'],
              ['1-2', '🎒 1–2 年级数感'],
              ['3-4', '📐 3–4 年级分数与几何'],
              ['5-6', '⚖️ 5–6 年级方程与冲刺'],
            ] as [GradeFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setGradeFilter(key);
                mathSfx.playPop();
              }}
              className={`h-9 px-3.5 rounded-full text-[12.5px] font-bold whitespace-nowrap shrink-0 transition-all ${
                gradeFilter === key
                  ? 'bg-white text-slate-950 shadow'
                  : 'bg-slate-800/80 border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 10 Physical Interactive Engines Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleGames.map((game) => {
            const clearedForGame = [1, 2, 3].filter(
              (lv) => (progress.clearedLevels[`${game.id}:${lv}`] || 0) > 0
            ).length;

            return (
              <div
                key={game.id}
                onClick={() => {
                  if (!game.ready) return;
                  mathSfx.playPop();
                  navigate(`/math/play/${game.id}`);
                }}
                role={game.ready ? 'button' : undefined}
                tabIndex={game.ready ? 0 : undefined}
                onKeyDown={(e) => {
                  if (game.ready && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    navigate(`/math/play/${game.id}`);
                  }
                }}
                className={`group relative rounded-3xl border p-4 flex flex-col justify-between gap-3 transition-all ${
                  game.ready
                    ? 'bg-slate-900/90 border-white/12 hover:border-white/30 hover:-translate-y-0.5 cursor-pointer shadow-lg'
                    : 'bg-slate-900/45 border-white/8 opacity-75'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-[24px] shadow-md shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${game.accentFrom}, ${game.accentTo})`,
                      }}
                    >
                      {game.emoji}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-slate-200">
                        {game.gradeLabel}
                      </span>
                      {game.ready ? (
                        <span className="text-[11px] font-bold text-amber-300">
                          {clearedForGame}/3 关已通关
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                          <Clock className="w-3 h-3" /> 第 2 批马上上线
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-[16px] font-black text-white group-hover:text-amber-300 transition-colors">
                      {game.title}
                    </h3>
                    <div className="text-[11.5px] font-semibold text-sky-300/90 mt-0.5">
                      {game.topic}
                    </div>
                  </div>

                  <p className="text-[12.5px] text-slate-300 leading-relaxed line-clamp-2">
                    {game.hookTagline}
                  </p>
                </div>

                <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 truncate">{game.abilityDimension}</span>
                  {game.ready ? (
                    <span className="h-8 px-3.5 rounded-full bg-white text-slate-950 font-black text-[12px] inline-flex items-center gap-1 group-hover:bg-amber-300 transition-colors shrink-0">
                      <Play className="w-3 h-3 fill-current" />
                      {clearedForGame > 0 ? '继续闯关' : '免费试玩'}
                    </span>
                  ) : (
                    <span className="h-8 px-3 rounded-full bg-white/8 text-slate-400 font-semibold text-[11.5px] inline-flex items-center shrink-0">
                      敬请期待
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Bottom Private-Domain Lead-Gen & Offer Card */}
        <section className="rounded-3xl bg-gradient-to-r from-indigo-950 via-slate-900 to-rose-950/70 border border-amber-400/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[12px] font-bold text-amber-300">
              {brand.teacherName} · {brand.teacherTitle}
            </div>
            <div className="text-[17px] font-black text-white">{brand.offerTitle}</div>
            <div className="text-[12.5px] text-slate-300">{brand.ctaText}</div>
          </div>
          <button
            type="button"
            onClick={() => setUnlockOpen(true)}
            className="h-12 px-6 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-[14px] shrink-0 shadow-lg active:scale-95"
          >
            {progress.unlockedAll ? '查看老师联系与福利' : `¥${brand.offerPrice} 解锁全套 / 免费领码`}
          </button>
        </section>
      </main>

      <UnlockSalesModal
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        brand={brand}
        progress={progress}
        onUnlocked={handleUnlocked}
      />

      <DiagnosticPosterModal
        open={posterOpen}
        onClose={() => setPosterOpen(false)}
        brand={brand}
        progress={progress}
        onUpdateProfile={handleUpdateProfile}
        onOpenUnlock={() => setUnlockOpen(true)}
      />
    </div>
  );
};
