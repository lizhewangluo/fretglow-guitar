import React from 'react';
import { Eye, Shuffle, Pencil, Volume2, Loader2 } from 'lucide-react';
import { mathVoice } from '../voiceCoach';
import { mathSfx } from '../soundFx';

interface CoachGuideBarProps {
  stepNumber: number;
  totalSteps: number;
  instruction: string;
  demoRunning?: boolean;
  onWatchDemo?: () => void;
  onNewProblem?: () => void;
  customOpen?: boolean;
  onToggleCustom?: () => void;
  customPanel?: React.ReactNode;
}

/**
 * High-contrast, kid-proof Step-by-Step Guide Bar displayed prominently at the top of every game engine.
 * Gives every user 3 crystal-clear powers:
 * 1) Unmistakable Step X / Y plain-Chinese guidance + voice readout
 * 2) "👀 看老师演一遍" live auto-demonstration
 * 3) "🎲 换一题" infinite random generator + "✏️ 自己出题" custom number editor
 */
export const CoachGuideBar: React.FC<CoachGuideBarProps> = ({
  stepNumber,
  totalSteps,
  instruction,
  demoRunning = false,
  onWatchDemo,
  onNewProblem,
  customOpen = false,
  onToggleCustom,
  customPanel,
}) => {
  return (
    <div className="rounded-2xl bg-gradient-to-r from-amber-500/18 via-orange-500/12 to-sky-500/15 border-2 border-amber-400/55 p-3 sm:p-3.5 space-y-2.5 shadow-lg">
      {/* Main Big Step Guidance Row */}
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 font-black text-[18px] flex items-center justify-center shrink-0 shadow">
          🦉
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
              {demoRunning ? '🎬 老师示范中…' : `第 ${Math.min(stepNumber, totalSteps)} 步 / 共 ${totalSteps} 步`}
            </span>
            <button
              type="button"
              onClick={() => mathVoice.speak(instruction, true)}
              className="text-[11px] font-bold text-amber-200 hover:text-white inline-flex items-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" /> 听老师读
            </button>
          </div>
          <div className="text-[14.5px] sm:text-[15.5px] font-extrabold text-white leading-snug mt-1">
            {instruction}
          </div>
        </div>
      </div>

      {/* 3 Clear Action Tools: Auto-Demo + Infinite Random + Custom Numbers */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap pt-1 border-t border-white/10">
        {onWatchDemo && (
          <button
            type="button"
            disabled={demoRunning}
            onClick={() => {
              mathSfx.playPop();
              onWatchDemo();
            }}
            className="h-8 px-3 rounded-full bg-sky-400 text-slate-950 font-black text-[12px] inline-flex items-center gap-1 shadow active:scale-95 disabled:opacity-60"
          >
            {demoRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
            {demoRunning ? '演示中…' : '👀 看老师演一遍'}
          </button>
        )}

        {onNewProblem && (
          <button
            type="button"
            disabled={demoRunning}
            onClick={() => {
              mathSfx.playPop(3);
              onNewProblem();
            }}
            className="h-8 px-3 rounded-full bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-400/60 text-emerald-200 font-bold text-[12px] inline-flex items-center gap-1 active:scale-95 disabled:opacity-50"
          >
            <Shuffle className="w-3.5 h-3.5" />
            🎲 换一题
          </button>
        )}

        {onToggleCustom && (
          <button
            type="button"
            disabled={demoRunning}
            onClick={() => {
              mathSfx.playPop(1);
              onToggleCustom();
            }}
            className={`h-8 px-3 rounded-full font-bold text-[12px] inline-flex items-center gap-1 active:scale-95 disabled:opacity-50 ${
              customOpen
                ? 'bg-white text-slate-950'
                : 'bg-white/10 hover:bg-white/20 border border-white/20 text-slate-100'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            ✏️ 自己出题
          </button>
        )}
      </div>

      {/* Expandable Custom Problem Editor */}
      {customOpen && customPanel && (
        <div className="rounded-xl bg-slate-950/75 border border-white/15 p-3">
          {customPanel}
        </div>
      )}
    </div>
  );
};
