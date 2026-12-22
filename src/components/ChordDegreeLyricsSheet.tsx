import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Edit3,
  Check,
  RotateCcw,
  Music2,
  AlignLeft,
  Sparkles,
  Repeat,
  X,
} from 'lucide-react';
import type { SongItem } from '../data/songs';
import {
  chordToArabicDegree,
  COMMON_PLAY_KEYS,
  getDegreeBadgeStyle,
  getKeyShiftSemitones,
  getKeySignatureLabel,
  transposeChordForKey,
  type ChartNotationMode,
} from '../utils/musicDegree';
import {
  clearCustomLyricsForSong,
  getCustomLyricsForSong,
  hasRichLyrics,
  parsePastedLyricsIntoSections,
  resolveSongSectionLyrics,
  saveCustomLyricsForSong,
} from '../data/songLyrics';
import { PLAY_STYLE_META, resolveSectionPlayStyle } from '../utils/songArrangement';
import { IosSegmentedControl } from './IosPrimitives';

interface ChordDegreeLyricsSheetProps {
  song: SongItem;
  notationMode: ChartNotationMode;
  onNotationModeChange: (mode: ChartNotationMode) => void;
  playKey: string;
  onPlayKeyChange: (key: string) => void;
  capo: number;
  lang: 'zh' | 'en';
  t: (zh: string, en: string) => string;
  activeBarNumber?: number | null;
  selectedChord?: string;
  loopSectionIdx?: number | null;
  onToggleLoopSection?: (sectionIdx: number) => void;
  onSelectBar?: (barNumber: number, transposedChord: string, melodyMidi?: number[]) => void;
  compact?: boolean;
}

export const ChordDegreeLyricsSheet: React.FC<ChordDegreeLyricsSheetProps> = ({
  song,
  notationMode,
  onNotationModeChange,
  playKey,
  onPlayKeyChange,
  capo,
  lang,
  t,
  activeBarNumber = null,
  selectedChord,
  loopSectionIdx = null,
  onToggleLoopSection,
  onSelectBar,
  compact = false,
}) => {
  const [showLyrics, setShowLyrics] = useState(true);
  const [lyricVersion, setLyricVersion] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftLyrics, setDraftLyrics] = useState('');
  const activeElRef = useRef<HTMLButtonElement | null>(null);

  const keyShift = useMemo(
    () => getKeyShiftSemitones(song.key, playKey),
    [song.key, playKey]
  );

  const lyricsBySection = useMemo(
    () => resolveSongSectionLyrics(song),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song, lyricVersion]
  );

  const isRich = useMemo(
    () => hasRichLyrics(song.id) || song.sections.some((s) => s.measures.some((m) => Boolean(m.lyric))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song, lyricVersion]
  );

  const hasCustomOverride = useMemo(
    () => Boolean(getCustomLyricsForSong(song.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song.id, lyricVersion]
  );

  // Smoothly keep the active playing bar visible when playing along
  useEffect(() => {
    if (activeBarNumber && activeElRef.current) {
      activeElRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeBarNumber]);

  const openLyricEditor = () => {
    const lines: string[] = [];
    song.sections.forEach((sec) => {
      const id = sec.id.toLowerCase();
      if (id.includes('intro') || id.includes('interlude') || id.includes('outro')) return;
      const arr = lyricsBySection[sec.id] ?? [];
      arr.forEach((line) => {
        if (line && !line.startsWith('（')) lines.push(line);
      });
    });
    setDraftLyrics(lines.join('\n'));
    setEditorOpen(true);
  };

  const handleSaveLyrics = () => {
    const parsed = parsePastedLyricsIntoSections(song, draftLyrics);
    saveCustomLyricsForSong(song.id, parsed);
    setLyricVersion((v) => v + 1);
    setEditorOpen(false);
    setShowLyrics(true);
  };

  const handleResetLyrics = () => {
    clearCustomLyricsForSong(song.id);
    setLyricVersion((v) => v + 1);
    setEditorOpen(false);
  };

  const keyList = useMemo(() => {
    const set = new Set<string>([song.key, ...COMMON_PLAY_KEYS]);
    return Array.from(set);
  }, [song.key]);

  const isChordLeadLayout = notationMode === 'chord' || notationMode === 'dual';

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {/* Top Notation Switcher + Transposition + Lyrics Controls */}
      {compact ? (
        /* Ultra-Compact Single-Row Toolbar inside PracticePlayer so Play/Pause fits on 1 screen */
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <div className="flex-1 min-w-0">
            <IosSegmentedControl
              size="sm"
              value={notationMode}
              onChange={onNotationModeChange}
              options={[
                { value: 'degree', label: t('级数', 'Deg') },
                { value: 'chord', label: t('和弦词', 'Chord') },
                { value: 'dual', label: t('双显', 'Dual') },
              ]}
            />
          </div>
          <select
            value={playKey}
            onChange={(e) => onPlayKeyChange(e.target.value)}
            aria-label={t('移调演奏调性', 'Play key')}
            className="h-8 px-2 rounded-[9px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[11.5px] font-bold font-readout text-[var(--accent)] shrink-0 focus:outline-none"
          >
            {keyList.map((k) => (
              <option key={k} value={k}>
                {k}调{k === song.key ? '(原)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowLyrics((v) => !v)}
            className={`h-8 px-2.5 rounded-[9px] text-[11.5px] font-bold shrink-0 transition ${
              showLyrics
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
            }`}
          >
            {showLyrics ? t('词', 'Lyr') : t('无词', 'Off')}
          </button>
        </div>
      ) : (
      <section className="ios-group p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex-1 min-w-[210px]">
            <IosSegmentedControl
              size="sm"
              value={notationMode}
              onChange={onNotationModeChange}
              options={[
                { value: 'degree', label: t('级数谱 1·6m', 'Degrees') },
                { value: 'chord', label: t('和弦歌词谱', 'Chords + Lyrics') },
                { value: 'dual', label: t('双显对照', 'Dual') },
              ]}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowLyrics((v) => !v)}
              className={`h-8 px-2.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1 transition ${
                showLyrics
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
              }`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
              {showLyrics ? t('歌词开', 'Lyrics On') : t('歌词关', 'Lyrics Off')}
            </button>
            <button
              type="button"
              onClick={openLyricEditor}
              className="h-8 px-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11.5px] font-semibold inline-flex items-center gap-1 transition"
            >
              <Edit3 className="w-3.5 h-3.5 text-[var(--accent)]" />
              {t('贴词/编辑', 'Edit Lyrics')}
            </button>
          </div>
        </div>

        {/* Live 1-Tap Transposition Strip (Demonstrates why 级数谱 is key-independent!) */}
        <div className="space-y-1.5 pt-1 border-t border-[var(--ios-separator)]">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[var(--text-muted)] inline-flex items-center gap-1">
              <Music2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              {notationMode === 'degree'
                ? t(
                    `级数恒定（${getKeySignatureLabel(playKey)}）· 切任意调自动换指型`,
                    `Key-Free Degrees (${getKeySignatureLabel(playKey)})`
                  )
                : t(
                    `当前演奏调：${playKey} 调${keyShift !== 0 ? `（由原 ${song.key} 调实时移调）` : '（原指型调）'}${capo > 0 ? ` · Capo ${capo}` : ''}`,
                    `Play Key: ${playKey}${capo > 0 ? ` · Capo ${capo}` : ''}`
                  )}
            </span>
            {keyShift !== 0 && (
              <button
                type="button"
                onClick={() => onPlayKeyChange(song.key)}
                className="text-[var(--accent)] font-bold shrink-0"
              >
                {t(`还原 ${song.key} 调`, `Reset ${song.key}`)}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pr-4">
            {keyList.map((k) => {
              const active = playKey === k;
              const isOrig = k === song.key;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onPlayKeyChange(k)}
                  className={`shrink-0 h-7 px-2.5 rounded-[9px] text-[11.5px] font-bold font-readout transition ${
                    active
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {k}
                  {isOrig ? t(' 原', '') : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Harmonic Function Legend in Degree Mode */}
        {notationMode === 'degree' && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#FA2D48]" />
                {t('主功能 1/3m/6m（家）', 'Tonic 1/3m/6m')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#007AFF]" />
                {t('下属 4/2m（推进）', 'Subdom 4/2m')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                {t('属功能 5/7（回家张力）', 'Dom 5/7')}
              </span>
            </div>
            {!isRich && (
              <span className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold">
                <Sparkles className="w-3 h-3" />
                {t('点「贴词」可导入完整原词', 'Paste full lyrics anytime')}
              </span>
            )}
          </div>
        )}

        {/* Inline Custom Lyrics / ChordPro Editor Drawer */}
        {editorOpen && (
          <div className="rounded-[14px] bg-[var(--bg-soft)] border border-[var(--accent)]/30 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12.5px] font-bold text-[var(--text-primary)]">
                {t('粘贴或编辑本曲歌词（每行对应 1 小节，支持带 [C] 或 [1] 标记）', 'Paste / Edit Lyrics (1 line per bar)')}
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="关闭歌词编辑"
                className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={6}
              value={draftLyrics}
              onChange={(e) => setDraftLyrics(e.target.value)}
              placeholder={t(
                '每行输入一小节歌词，例如：\n长亭外，古道边，\n芳草碧连天，\n晚风拂柳笛声残，\n夕阳山外山。',
                'Enter one lyric phrase per line...'
              )}
              className="w-full p-2.5 rounded-[10px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[13px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex items-center justify-between gap-2">
              {hasCustomOverride ? (
                <button
                  type="button"
                  onClick={handleResetLyrics}
                  className="h-8 px-3 rounded-full bg-[var(--bg-card)] text-[11.5px] font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t('恢复默认', 'Restore Default')}
                </button>
              ) : (
                <span className="text-[11px] text-[var(--text-muted)]">
                  {t('仅保存在本地，切级数谱/和弦谱即时生效', 'Saved locally & synced across views')}
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveLyrics}
                className="h-8 px-4 rounded-full bg-[var(--accent)] text-white text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 transition"
              >
                <Check className="w-3.5 h-3.5" />
                {t('保存歌词', 'Save Lyrics')}
              </button>
            </div>
          </div>
        )}
      </section>
      )}

      {/* Section-by-Section Sheet Rendering */}
      <div className={compact ? 'space-y-2.5 max-h-[250px] overflow-y-auto pr-0.5' : 'space-y-4'}>
        {song.sections.map((section, sIdx) => {
          const styleMeta = PLAY_STYLE_META[resolveSectionPlayStyle(section, song, sIdx)];
          const secLyrics = lyricsBySection[section.id] ?? [];
          const isLooped = loopSectionIdx === sIdx;

          return (
            <div key={section.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {onToggleLoopSection ? (
                    <button
                      type="button"
                      onClick={() => onToggleLoopSection(sIdx)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-bold transition ${
                        isLooped
                          ? 'bg-[#FF9500] text-white'
                          : 'bg-[var(--bg-soft)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'
                      }`}
                    >
                      <Repeat className="w-3 h-3" />
                      <span className="truncate">{lang === 'zh' ? section.nameZh : section.nameEn}</span>
                    </button>
                  ) : (
                    <span className="text-[12.5px] font-bold text-[var(--text-secondary)] truncate">
                      {lang === 'zh' ? section.nameZh : section.nameEn}
                    </span>
                  )}
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-md bg-[var(--bg-soft)] text-[10.5px] font-mono font-bold text-[var(--accent)]">
                  {styleMeta.patternText}
                </span>
              </div>

              <section className="ios-group p-3 sm:p-4">
                {!isChordLeadLayout ? (
                  /* === MODE A: NASHVILLE / CHINESE ARABIC DEGREE CHART (级数谱) === */
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {section.measures.map((m, mIdx) => {
                      const degInfo = chordToArabicDegree(m.chord, song.key);
                      const liveChord = transposeChordForKey(m.chord, keyShift, playKey);
                      const isActiveBar = activeBarNumber === m.bar;
                      const isSelected = !activeBarNumber && selectedChord === liveChord;
                      const badgeStyle = getDegreeBadgeStyle(degInfo.func, isActiveBar);
                      const lyricLine = secLyrics[mIdx] ?? '';

                      return (
                        <button
                          key={m.bar}
                          ref={isActiveBar ? activeElRef : undefined}
                          type="button"
                          onClick={() => onSelectBar?.(m.bar, liveChord, m.melodyMidi)}
                          className={`text-left p-2.5 sm:p-3 rounded-[14px] border transition-all active:scale-[0.98] ${
                            isActiveBar
                              ? 'bg-[#FA2D48] text-white border-[#FA2D48] shadow-[0_8px_20px_-6px_rgba(250,45,72,0.5)]'
                              : isSelected
                                ? 'bg-[var(--accent-soft)] border-[var(--accent)]/45 text-[var(--text-primary)]'
                                : 'bg-[var(--bg-soft)]/75 border-transparent hover:border-[var(--border-subtle)] text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10.5px] font-readout">
                            <span className={isActiveBar ? 'text-white/80' : 'text-[var(--text-muted)]'}>
                              m.{m.bar}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-[6px] text-[10px] font-bold"
                              style={
                                isActiveBar
                                  ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }
                                  : { backgroundColor: badgeStyle.bg, color: badgeStyle.text }
                              }
                            >
                              {liveChord}
                            </span>
                          </div>

                          {/* Hero Arabic Degree Numeral (flush superscript quality so 5⁷ never reads as "5 7") */}
                          <div className="mt-1 flex items-start font-readout">
                            <span
                              className="text-[26px] sm:text-[28px] font-black leading-none tracking-tight"
                              style={{ color: isActiveBar ? '#FFFFFF' : badgeStyle.text }}
                            >
                              {degInfo.rootNum}
                            </span>
                            {degInfo.quality && (
                              <span
                                className={`ml-[1px] font-extrabold leading-none ${
                                  /^[0-9]/.test(degInfo.quality)
                                    ? 'text-[13px] -mt-0.5'
                                    : 'text-[14px] self-end mb-0.5'
                                } ${isActiveBar ? 'text-white/95' : 'text-[var(--text-primary)]'}`}
                              >
                                {degInfo.quality}
                              </span>
                            )}
                            {degInfo.bassNum && (
                              <span
                                className={`ml-0.5 text-[13px] font-bold leading-none self-end mb-0.5 ${
                                  isActiveBar ? 'text-white/80' : 'text-[var(--text-secondary)]'
                                }`}
                              >
                                /{degInfo.bassNum}
                              </span>
                            )}
                          </div>

                          {/* Optional Bar-Synced Lyrics right beneath the degree */}
                          {showLyrics && lyricLine && (
                            <p
                              className={`mt-1.5 text-[12px] font-medium leading-snug line-clamp-2 ${
                                isActiveBar
                                  ? 'text-white/95'
                                  : lyricLine.startsWith('（')
                                    ? 'text-[var(--text-muted)]'
                                    : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {lyricLine}
                            </p>
                          )}

                          {/* Compact Jianpu cue */}
                          <div
                            className={`mt-1 text-[10.5px] font-mono truncate ${
                              isActiveBar ? 'text-white/75' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {m.jianpu}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  /* === MODE B & C: CHORD-ABOVE-LYRICS SING-ALONG LEAD SHEET (和弦歌词谱 / 双显) === */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {section.measures.map((m, mIdx) => {
                      const degInfo = chordToArabicDegree(m.chord, song.key);
                      const liveChord = transposeChordForKey(m.chord, keyShift, playKey);
                      const isActiveBar = activeBarNumber === m.bar;
                      const isSelected = !activeBarNumber && selectedChord === liveChord;
                      const badgeStyle = getDegreeBadgeStyle(degInfo.func, isActiveBar);
                      const lyricLine = secLyrics[mIdx] ?? '';

                      return (
                        <button
                          key={m.bar}
                          ref={isActiveBar ? activeElRef : undefined}
                          type="button"
                          onClick={() => onSelectBar?.(m.bar, liveChord, m.melodyMidi)}
                          className={`text-left px-3.5 py-2.5 rounded-[14px] border transition-all active:scale-[0.99] space-y-1.5 ${
                            isActiveBar
                              ? 'bg-[#FA2D48]/10 border-[#FA2D48] ring-1 ring-[#FA2D48]/40'
                              : isSelected
                                ? 'bg-[var(--accent-soft)]/75 border-[var(--accent)]/40'
                                : 'bg-[var(--bg-soft)]/65 border-transparent hover:border-[var(--border-subtle)]'
                          }`}
                        >
                          {/* Top Anchor Line: Chord Pill (and Degree Pill in Dual Mode) directly ABOVE Lyrics */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-[8px] text-[15px] font-black font-readout leading-tight ${
                                  isActiveBar
                                    ? 'bg-[#FA2D48] text-white shadow-xs'
                                    : 'bg-[var(--bg-card)] text-[var(--accent)] border border-[var(--accent)]/25'
                                }`}
                              >
                                {liveChord}
                              </span>

                              {notationMode === 'dual' && (
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded-[7px] text-[12px] font-extrabold font-readout"
                                  style={{
                                    backgroundColor: badgeStyle.bg,
                                    color: badgeStyle.text,
                                  }}
                                >
                                  {degInfo.degree}
                                </span>
                              )}

                              {(m.tagZh || m.tagEn) && (
                                <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                                  {lang === 'zh' ? m.tagZh : m.tagEn}
                                </span>
                              )}
                            </div>

                            <span className="text-[10.5px] font-readout text-[var(--text-muted)] shrink-0">
                              m.{m.bar}
                            </span>
                          </div>

                          {/* Songbook Sing-Along Lyric Line right under the chord */}
                          {showLyrics && (
                            <div
                              className={`text-[15.5px] sm:text-[16px] font-semibold tracking-wide leading-snug ${
                                isActiveBar
                                  ? 'text-[#FA2D48]'
                                  : lyricLine.startsWith('（')
                                    ? 'text-[var(--text-muted)] text-[13px] font-medium'
                                    : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {lyricLine || `${m.jianpu}`}
                            </div>
                          )}

                          {/* Subtle Jianpu melody reference */}
                          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                            <span>{t('简谱', 'Jianpu')} {m.jianpu}</span>
                            {notationMode === 'chord' && (
                              <span className="font-readout font-semibold opacity-75">
                                {t('级数', 'Deg')} {degInfo.degree}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          );
        })}
      </div>
    </div>
  );
};
