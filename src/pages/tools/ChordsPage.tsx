import React, { useMemo, useState } from 'react';
import { Search, Volume2, Sparkles, X } from 'lucide-react';
import { useApp } from '../../services/appState';
import { ALL_CHORDS, CHORD_CATEGORIES, type ChordCategory, type ChordItem } from '../../data/chords';
import { guitarSynth } from '../../audio/guitarSynth';
import { ChordDiagram } from '../../components/ChordDiagram';
import { IosSheetGrabber } from '../../components/IosPrimitives';

export const ChordsPage: React.FC = () => {
  const { lang, t, openCoach } = useApp();

  const [category, setCategory] = useState<ChordCategory>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ChordItem | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: ALL_CHORDS.length };
    ALL_CHORDS.forEach((c) => {
      map[c.category] = (map[c.category] ?? 0) + 1;
    });
    return map;
  }, []);

  const filtered = useMemo(() => {
    return ALL_CHORDS.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.feelZh.toLowerCase().includes(q) ||
          c.songs.some((s) => s.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [category, query]);

  const beginnerQuickChords = useMemo(() => {
    const names = ['C', 'G', 'Am', 'Em', 'Dm', 'F', 'D', 'A'];
    return names
      .map((n) => ALL_CHORDS.find((c) => c.name === n))
      .filter((c): c is ChordItem => Boolean(c));
  }, []);

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('搜和弦名或歌名（如 C / Am / 卡农）', 'Search chord or song...')}
          className="w-full pl-9 pr-4 py-2.5 rounded-2xl surface-card text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
        />
      </div>

      {/* 1-Tap Beginner Top 8 Chords Bar */}
      {!query.trim() && (
        <div className="space-y-1.5">
          <div className="text-[12px] font-bold text-[var(--text-muted)] px-1">
            {t('⭐ 新手最常用的 8 个和弦（点一下直接听声看按法）', 'Top 8 Beginner Chords (Tap to Hear & View)')}
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {beginnerQuickChords.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSelected(ch);
                  guitarSynth.strumChord(ch.frets, { volume: 0.58 });
                }}
                className="h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[14px] font-black text-[var(--text-primary)] hover:border-[var(--accent)] active:scale-95 transition-all"
              >
                {ch.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 10 Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CHORD_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              category === cat.id
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            {lang === 'zh' ? cat.labelZh : cat.labelEn} {counts[cat.id] ?? 0}
          </button>
        ))}
      </div>

      {/* Chords Grid / Empty State */}
      {filtered.length === 0 ? (
        <div className="ios-group p-8 text-center space-y-2 text-[13.5px] text-[var(--text-muted)]">
          <div>{t('没有找到匹配的和弦，试试搜索 C、G、Am、Fmaj7 或切换分类。', 'No matching chords found. Try C, G, Am, or Fmaj7.')}</div>
        </div>
      ) : (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {filtered.map((ch) => (
          <div
            key={ch.id}
            onClick={() => {
              setSelected(ch);
              guitarSynth.strumChord(ch.frets, { volume: 0.56 });
            }}
            className="surface-card rounded-2xl p-3 flex flex-col items-center cursor-pointer hover:border-[var(--accent)] transition-all"
          >
            <div className="w-full flex items-center justify-between mb-1">
              <span className="font-extrabold text-base text-[var(--text-primary)]">{ch.name}</span>
              <span className="text-[10px] font-bold text-amber-500">{'★'.repeat(ch.difficulty)}</span>
            </div>
            <ChordDiagram frets={ch.frets} fingers={ch.fingers} barre={ch.barre} size="sm" interactive={false} />
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)] text-center line-clamp-1">
              {lang === 'zh' ? ch.feelZh : ch.feelEn}
            </p>
          </div>
        ))}
      </div>
      )}

      {/* AI-Enriched Chord Detail Modal (Matches Guitar123 Chord Modal) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-[24px] sm:rounded-[22px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] px-5 pb-5 pt-1 safe-bottom space-y-4 max-h-[86dvh] overflow-y-auto shadow-2xl"
          >
            <IosSheetGrabber />
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-black text-[var(--text-primary)]">{selected.name}</h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300 text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    {t('按法图解', 'Finger Guide')}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {t('①食指 · ②中指 · ③无名指 · ④小指', '① Index · ② Middle · ③ Ring · ④ Pinky')}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 rounded-full bg-[var(--bg-soft)]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center py-2">
              <ChordDiagram
                name={selected.name}
                frets={selected.frets}
                fingers={selected.fingers}
                barre={selected.barre}
                size="lg"
              />
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => guitarSynth.strumChord(selected.frets, { volume: 0.6 })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-extrabold"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {t('扫弦试听', 'Strum')}
                </button>
                <button
                  onClick={() => guitarSynth.arpeggioChord(selected.frets, { stepSec: 0.22 })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--bg-soft)] text-[var(--text-primary)] text-xs font-bold border border-[var(--border-subtle)]"
                >
                  {t('逐弦分解试听', 'Arpeggio')}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3 rounded-2xl bg-[var(--bg-soft)]">
                <strong className="text-[var(--text-primary)]">🎧 {t('听感色彩', 'Sonic Feel')}：</strong>
                <span className="text-[var(--text-secondary)]">{lang === 'zh' ? selected.feelZh : selected.feelEn}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-soft)]">
                <strong className="text-[var(--text-primary)]">🧭 {t('和声功能', 'Harmonic Role')}：</strong>
                <span className="text-[var(--text-secondary)]">{lang === 'zh' ? selected.functionZh : selected.functionEn}</span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                <strong className="text-amber-800 dark:text-amber-200">💡 {t('按弦技巧', 'Technique Tip')}：</strong>
                <span className="text-amber-900 dark:text-amber-100">{lang === 'zh' ? selected.tipZh : selected.tipEn}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs font-bold text-[var(--text-muted)]">{t('常见曲目', 'Famous Songs')}:</span>
                {selected.songs.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-xs font-semibold text-[var(--text-primary)]">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                const nm = selected.name;
                setSelected(null);
                openCoach({ page: `和弦 ${nm}` }, t(`我按 ${nm} 和弦容易打品或换和弦慢，有什么练习技巧？`, `How can I press and switch to ${nm} cleanly?`));
              }}
              className="w-full py-2.5 rounded-2xl bg-[var(--text-primary)] text-[var(--bg-card)] text-xs font-extrabold"
            >
              ✨ {t(`让 AI 陪练给我定制 ${selected.name} 转换练习`, `Ask AI Coach for ${selected.name} Drills`)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
