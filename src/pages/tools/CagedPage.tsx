import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { useApp } from '../../services/appState';
import { CHROMATIC_SHARP, STRING_LABELS, getCagedPositions } from '../../data/musicTheory';
import { guitarSynth } from '../../audio/guitarSynth';
import { ChordDiagram } from '../../components/ChordDiagram';

export const CagedPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t } = useApp();
  const [root, setRoot] = useState('C');
  const [activeShape, setActiveShape] = useState<'C' | 'A' | 'G' | 'E' | 'D' | 'ALL'>('ALL');

  const positions = useMemo(() => getCagedPositions(root), [root]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>
        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
          EP.09 {t('5 块拼图通全指板', '5 Shapes Full Neck')}
        </span>
      </div>

      {/* Root Picker */}
      <section className="surface-card rounded-3xl p-5 space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
            {t(`CAGED 全指板系统 · ${root} 大三和弦 5 大把位`, `CAGED System · 5 Shapes of ${root} Major`)}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {t(
              '记住单词 C-A-G-E-D 就是从 0 品到 15 品铁打的循环顺序：前一块拼图右侧的根音，正是下一块拼图的起点！',
              'The word C-A-G-E-D IS the exact left-to-right interlocking order across the guitar neck!'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHROMATIC_SHARP.map((n) => (
            <button
              key={n}
              onClick={() => setRoot(n)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                root === n
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Full-Neck 0-15 Fret Interlocking Ribbon */}
        <div className="rounded-2xl bg-slate-950 p-3.5 text-white overflow-x-auto">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
            <span>{t('全指板 5 块拼图咬合俯视图（白框 = 根音）', 'Full-Neck CAGED Interlocking Map (White Ring = Root)')}</span>
            <button
              onClick={() => setActiveShape('ALL')}
              className={`px-2 py-0.5 rounded-full font-bold ${activeShape === 'ALL' ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-300'}`}
            >
              {t('显示全部 5 型', 'Show All 5')}
            </button>
          </div>
          <div className="min-w-[680px] space-y-1.5">
            {[5, 4, 3, 2, 1, 0].map((sIdx) => (
              <div key={sIdx} className="flex items-center gap-1">
                <span className="w-7 text-[10px] font-bold text-slate-400">{STRING_LABELS[sIdx]}</span>
                <div className="flex-1 grid grid-cols-16 gap-1">
                  {Array.from({ length: 16 }).map((_, f) => {
                    const matched = positions.filter(
                      (p) => (activeShape === 'ALL' || activeShape === p.shape) && p.frets[sIdx] === f
                    );
                    const top = matched[0];
                    const isRoot = top && top.rootStrings.includes(sIdx);
                    return (
                      <button
                        key={f}
                        onClick={() => guitarSynth.playStringFret(sIdx, f)}
                        className="h-7 rounded-md text-[10px] font-extrabold flex items-center justify-center transition-transform active:scale-90"
                        style={
                          top
                            ? {
                                backgroundColor: top.color,
                                color: '#fff',
                                boxShadow: isRoot ? '0 0 0 2px #fff inset' : undefined,
                              }
                            : { backgroundColor: 'rgba(255,255,255,0.05)', color: '#475569' }
                        }
                      >
                        {top ? top.shape : '·'}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="flex items-center gap-1 pt-1">
              <span className="w-7" />
              <div className="flex-1 grid grid-cols-16 gap-1 text-center text-[10px] font-bold text-slate-500">
                {Array.from({ length: 16 }).map((_, f) => (
                  <span key={f} className={[3, 5, 7, 9, 12, 15].includes(f) ? 'text-amber-400' : ''}>{f}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Interactive Position Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {positions.map((pos) => {
          const isSelected = activeShape === pos.shape;
          return (
            <div
              key={pos.shape}
              onClick={() => {
                setActiveShape((prev) => (prev === pos.shape ? 'ALL' : pos.shape));
                guitarSynth.strumChord(pos.frets, { volume: 0.56 });
              }}
              className={`surface-card rounded-2xl p-3.5 flex flex-col items-center justify-between gap-2 cursor-pointer transition-all border-2 ${
                isSelected ? 'scale-[1.02]' : 'border-transparent hover:border-[var(--border-subtle)]'
              }`}
              style={isSelected ? { borderColor: pos.color } : undefined}
            >
              <div className="w-full flex items-center justify-between">
                <span className="px-2 py-0.5 rounded-lg text-xs font-black text-white" style={{ backgroundColor: pos.color }}>
                  {pos.shape} {t('型', 'Shape')}
                </span>
                <span className="text-[11px] font-bold text-[var(--text-muted)]">
                  {pos.baseFret === 0 ? t('开放把位', 'Open') : `${pos.baseFret} fr`}
                </span>
              </div>

              <ChordDiagram frets={pos.frets} size="sm" interactive={false} />

              <p className="text-[11px] text-center text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh' ? pos.tipZh : pos.tipEn}
              </p>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  guitarSynth.strumChord(pos.frets, { volume: 0.58 });
                }}
                className="w-full py-1.5 rounded-xl bg-[var(--bg-soft)] text-[11px] font-bold text-[var(--text-primary)] inline-flex items-center justify-center gap-1"
              >
                <Volume2 className="w-3 h-3 text-[var(--accent)]" />
                {t('试听此把位', 'Hear')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
