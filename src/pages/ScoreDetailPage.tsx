import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Play,
  Pause,
  Compass,
  ShieldCheck,
  Volume2,
  Minus,
  Plus,
  Share,
  Maximize2,
  Headphones,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { transposeChordName } from '../data/musicTheory';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from '../components/ChordDiagram';
import { TabMeasureView } from '../components/TabMeasureView';
import { ScrollingTabJianpu } from '../components/ScrollingTabJianpu';
import { ScoreExportModal } from '../components/ScoreExportModal';
import { ChordDegreeLyricsSheet } from '../components/ChordDegreeLyricsSheet';
import { IosSegmentedControl } from '../components/IosPrimitives';
import {
  buildSongTabTimeline,
  playTabNoteEvent,
} from '../utils/songArrangement';
import {
  chordToArabicDegree,
  getKeyShiftSemitones,
  transposeChordForKey,
} from '../utils/musicDegree';

export const ScoreDetailPage: React.FC = () => {
  const { id } = useParams();
  const { lang, t, stats, voice, openCoach, chartNotationMode, setChartNotationMode } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const tabTimeline = useMemo(() => buildSongTabTimeline(song), [song]);
  const totalBars = useMemo(
    () => song.sections.reduce((acc, s) => acc + s.measures.length, 0),
    [song]
  );

  const [capo, setCapo] = useState(song.capo);
  const [playKey, setPlayKey] = useState(song.key);
  const [scoreViewTab, setScoreViewTab] = useState<'sheet' | 'tab'>('sheet');
  const [selectedChord, setSelectedChord] = useState<string>(
    song.sections[0]?.measures[0]?.chord ?? 'C'
  );
  const [exportOpen, setExportOpen] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewEvIdx, setPreviewEvIdx] = useState(0);
  const [previewSectionIdx, setPreviewSectionIdx] = useState<number | null>(null);
  const [previewEpoch, setPreviewEpoch] = useState(0);
  const previewTimerRef = useRef<number | null>(null);
  const previewEvRef = useRef(0);
  const capoRef = useRef(capo);
  const keyShiftRef = useRef(0);
  const playKeyRef = useRef(playKey);
  const voiceRef = useRef(voice);

  const keyShift = useMemo(() => getKeyShiftSemitones(song.key, playKey), [song.key, playKey]);

  useEffect(() => { capoRef.current = capo; }, [capo]);
  useEffect(() => { keyShiftRef.current = keyShift; playKeyRef.current = playKey; }, [keyShift, playKey]);
  useEffect(() => { voiceRef.current = voice; }, [voice]);

  useEffect(() => {
    setCapo(song.capo);
    setPlayKey(song.key);
    setSelectedChord(song.sections[0]?.measures[0]?.chord ?? 'C');
    setPreviewPlaying(false);
    setPreviewEvIdx(0);
    setPreviewSectionIdx(null);
    previewEvRef.current = 0;
    setPreviewEpoch((e) => e + 1);
  }, [song.id]);

  const previewLoopRange = useMemo<[number, number] | null>(() => {
    if (previewSectionIdx === null) return null;
    const s = tabTimeline.sectionStartEventIdx[previewSectionIdx];
    const e = tabTimeline.sectionEndEventIdx[previewSectionIdx];
    if (s === undefined || e === undefined) return null;
    return [s, e];
  }, [previewSectionIdx, tabTimeline]);

  useEffect(() => {
    if (!previewPlaying) {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      return;
    }
    const events = tabTimeline.events;
    if (events.length === 0) return;
    guitarSynth.unlock();
    let cancelled = false;
    const beatMs = (60 / Math.max(44, song.bpm)) * 1000;
    const minEv = previewLoopRange ? previewLoopRange[0] : 0;
    const maxEv = previewLoopRange ? previewLoopRange[1] : events.length - 1;
    let cursor = previewEvRef.current;
    if (cursor < minEv || cursor > maxEv) cursor = minEv;
    setPreviewEpoch((e) => e + 1);

    const step = (idx: number) => {
      if (cancelled) return;
      const ev = events[idx];
      if (!ev) return;
      previewEvRef.current = idx;
      setPreviewEvIdx(idx);
      if (ev.chordName) {
        setSelectedChord(transposeChordForKey(ev.chordName, keyShiftRef.current, playKeyRef.current));
      }
      playTabNoteEvent(ev, capoRef.current + keyShiftRef.current, voiceRef.current);
      previewTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        step(idx + 1 > maxEv ? minEv : idx + 1);
      }, Math.max(60, Math.round(ev.beats * beatMs)));
    };
    step(cursor);

    return () => {
      cancelled = true;
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
    };
  }, [previewPlaying, tabTimeline, previewLoopRange, song.bpm]);

  const uniqueChords = useMemo(() => {
    const set = new Set<string>();
    song.sections.forEach((sec) =>
      sec.measures.forEach((m) => set.add(transposeChordForKey(m.chord, keyShift, playKey)))
    );
    return Array.from(set);
  }, [song, keyShift, playKey]);

  const activePreviewBar = previewPlaying ? (tabTimeline.events[previewEvIdx]?.barNumber ?? null) : null;
  const activeChordObj = findChordByName(selectedChord);

  const playMeasure = (chordName: string, melodyMidi?: number[]) => {
    setSelectedChord(chordName);
    const ch = findChordByName(chordName);
    guitarSynth.unlock();
    guitarSynth.strumChord(ch.frets, { capo, volume: 0.56 });
    if (melodyMidi && melodyMidi.length > 0) {
      melodyMidi.forEach((m, idx) => {
        guitarSynth.playNote(m + capo + keyShift, { delaySec: 0.14 + idx * 0.24, volume: 0.42 });
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Apple Music Album-Style Header Card */}
      <section className="ios-group p-5 space-y-4 relative overflow-hidden">
        <div className="flex items-center gap-4">
          {/* Vibrant Apple Music Album Cover Artwork */}
          <div
            className="w-[84px] h-[84px] rounded-[20px] shrink-0 flex flex-col items-center justify-center text-white relative overflow-hidden font-readout"
            style={{
              background: 'linear-gradient(145deg, #1E102B 0%, #6D143C 45%, #FA2D48 92%, #FF6B4A 100%)',
              boxShadow: '0 12px 26px -8px rgba(250, 45, 72, 0.45), inset 0 1px 0 rgba(255,255,255,0.35)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-5 -right-5 w-16 h-16 rounded-full border border-white/25"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2 -right-2 w-10 h-10 rounded-full border border-white/20"
            />
            <span className="relative text-[28px] font-black leading-none tracking-tight drop-shadow-xs">
              {song.key}
            </span>
            <span className="relative text-[11px] font-semibold text-white/85 mt-1">{song.timeSig}</span>
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--text-primary)] leading-tight truncate">
              {song.title}
            </h1>
            <p className="text-[15px] font-medium text-[var(--accent)] mt-0.5 truncate">{song.artist}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--text-muted)] mt-1">
              <span>{lang === 'zh' ? song.genreZh : song.genreEn}</span>
              <span>·</span>
              <span>{song.bpm} BPM</span>
              <span>·</span>
              <span className="font-semibold text-[var(--text-secondary)]">
                {t(`${totalBars} 小节 / ${song.sections.length} 段全曲`, `${totalBars} bars · ${song.sections.length} sections`)}
              </span>
              {song.verified && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 text-[#34C759] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t('已校准', 'Verified')}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Two Apple Music Primary Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            to={`/practice/${song.id}${capo !== song.capo ? `?capo=${capo}` : ''}`}
            className="h-11 rounded-[13px] text-white text-[15px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            style={{
              background: 'linear-gradient(135deg, #FA2D48 0%, #FF5E3A 100%)',
              boxShadow: '0 8px 18px -6px rgba(250, 45, 72, 0.5)',
            }}
          >
            <Play className="w-4 h-4 fill-current" />
            {t('开始跟弹', 'Play Along')}
          </Link>
          <Link
            to={`/score/${song.id}/live`}
            className="h-11 rounded-[13px] bg-[var(--accent-soft)] text-[var(--accent)] text-[15px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
          >
            <Compass className="w-4 h-4" />
            {t('现场讲解', 'Live Guide')}
          </Link>
        </div>

        {/* Compact 3-Action Secondary Bar */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--ios-separator)]">
          <Link
            to={`/practice/${song.id}?mode=stage`}
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <Maximize2 className="w-4 h-4 text-[var(--accent)]" />
            <span>{t('全屏谱架', 'Stage')}</span>
          </Link>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <Share className="w-4 h-4 text-[var(--ios-blue)]" />
            <span>{t('导出长图', 'Export')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openCoach(
                { page: song.title, detail: `Key ${song.key}, ${song.bpm} BPM` },
                t(`请帮我拆解《${song.title}》最容易卡壳的换和弦技巧`, `Tips for smoothly playing ${song.title}`)
              )
            }
            className="py-2 rounded-[10px] text-[12px] font-medium text-[var(--text-secondary)] flex flex-col items-center gap-1 active:bg-[var(--ios-fill)]"
          >
            <Headphones className="w-4 h-4 text-[var(--text-primary)]" />
            <span>{t('问 AI 教练', 'Ask AI')}</span>
          </button>
        </div>

        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--ios-separator)]">
          {lang === 'zh' ? song.hookZh : song.hookEn}
        </p>
      </section>

      {/* Chords Strip & Capo Stepper */}
      <div>
        <div className="ios-section-header flex items-center justify-between">
          <span>{t('本曲和弦与变调夹', 'CHORDS & CAPO')}</span>
          {capo > 0 && (
            <span className="text-[var(--accent)]">
              {t('实际音高', 'Sounds')} {transposeChordName(song.key, capo)}
            </span>
          )}
        </div>
        <section className="ios-group p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {uniqueChords.map((ch) => {
                const deg = chordToArabicDegree(ch, playKey).degree;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setSelectedChord(ch);
                      guitarSynth.unlock();
                      guitarSynth.strumChord(findChordByName(ch).frets, { capo });
                    }}
                    className={`px-3 py-1.5 rounded-[10px] text-[13px] font-semibold transition-colors inline-flex items-center gap-1 ${
                      selectedChord === ch
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                    }`}
                  >
                    {chartNotationMode !== 'chord' && (
                      <span className={`text-[11px] font-readout ${selectedChord === ch ? 'text-white/85' : 'text-[var(--accent)]'}`}>
                        {deg}
                      </span>
                    )}
                    <span>{ch}</span>
                  </button>
                );
              })}
            </div>

            <div className="shrink-0 inline-flex items-center gap-1.5 px-2 py-1 rounded-[10px] bg-[var(--bg-soft)] text-[12px] font-semibold">
              <span className="text-[var(--text-muted)] pl-1">Capo</span>
              <button
                type="button"
                onClick={() => setCapo((c) => Math.max(0, c - 1))}
                className="w-6 h-6 rounded-[6px] bg-[var(--bg-card)] inline-flex items-center justify-center shadow-xs"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-4 text-center text-[var(--accent)] tabular-nums">{capo}</span>
              <button
                type="button"
                onClick={() => setCapo((c) => Math.min(7, c + 1))}
                className="w-6 h-6 rounded-[6px] bg-[var(--bg-card)] inline-flex items-center justify-center shadow-xs"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Active Chord Diagram + Audio + TAB */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-3 border-t border-[var(--ios-separator)]">
            <div className="md:col-span-4 flex justify-center">
              <ChordDiagram
                name={activeChordObj.name}
                frets={activeChordObj.frets}
                fingers={activeChordObj.fingers}
                barre={activeChordObj.barre}
                capo={capo}
                size="md"
                showTitle
              />
            </div>
            <div className="md:col-span-4 space-y-2 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <span className="text-[18px] font-bold text-[var(--text-primary)]">{activeChordObj.name}</span>
                <button
                  type="button"
                  onClick={() => guitarSynth.strumChord(activeChordObj.frets, { capo })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-semibold"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {t('扫弦', 'Strum')}
                </button>
                <button
                  type="button"
                  onClick={() => guitarSynth.arpeggioChord(activeChordObj.frets, { capo })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[12px] font-semibold"
                >
                  {t('分解', 'Arp')}
                </button>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh' ? activeChordObj.feelZh : activeChordObj.feelEn}
              </p>
              <p className="text-[12px] text-[var(--text-muted)] leading-relaxed">
                {lang === 'zh' ? activeChordObj.tipZh : activeChordObj.tipEn}
              </p>
            </div>
            <div className="md:col-span-4 p-2.5 rounded-[12px] bg-[var(--bg-soft)]">
              <div className="text-[11px] font-semibold text-[var(--text-muted)] text-center mb-1">
                {t('六线谱分解示范', '6-String TAB')}
              </div>
              <TabMeasureView chordName={activeChordObj.name} beats={song.timeSig === '3/4' ? 3 : 4} capo={capo} compact />
            </div>
          </div>
        </section>
      </div>

      {/* Primary Score View Switcher: 级数 / 和弦歌词弹唱谱  vs  全曲六线谱总谱 */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 max-w-[300px]">
            <IosSegmentedControl
              value={scoreViewTab}
              onChange={setScoreViewTab}
              options={[
                { value: 'sheet', label: t('级数 / 和弦歌词谱', 'Degree & Lyrics') },
                { value: 'tab', label: t(`六线谱总谱 (${totalBars})`, `6-Line TAB (${totalBars})`) },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => setPreviewPlaying((p) => !p)}
            className={`shrink-0 h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full text-[12px] font-bold transition-colors ${
              previewPlaying
                ? 'bg-[#FA2D48] text-white shadow-sm'
                : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            {previewPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {previewPlaying ? t('暂停试听', 'Pause') : t('试听跟弹', 'Play')}
          </button>
        </div>

        {scoreViewTab === 'sheet' ? (
          <ChordDegreeLyricsSheet
            song={song}
            notationMode={chartNotationMode}
            onNotationModeChange={setChartNotationMode}
            playKey={playKey}
            onPlayKeyChange={(nextK) => {
              setPlayKey(nextK);
              const firstOrig = song.sections[0]?.measures[0]?.chord ?? 'C';
              setSelectedChord(transposeChordForKey(firstOrig, getKeyShiftSemitones(song.key, nextK), nextK));
            }}
            capo={capo}
            lang={lang}
            t={t}
            activeBarNumber={activePreviewBar}
            selectedChord={selectedChord}
            onSelectBar={(_barNumber, transposedChord, melodyMidi) =>
              playMeasure(transposedChord, melodyMidi)
            }
          />
        ) : (
          <section className="ios-group p-3.5 sm:p-4 space-y-3">
            {/* Section Filter / Quick Jump Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setPreviewSectionIdx(null);
                  previewEvRef.current = 0;
                  setPreviewEvIdx(0);
                  setPreviewEpoch((e) => e + 1);
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold shrink-0 transition-colors ${
                  previewSectionIdx === null
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                }`}
              >
                {t(`全曲 ${totalBars} 小节`, `Full (${totalBars})`)}
              </button>
              {song.sections.map((sec, sIdx) => {
                const active = previewSectionIdx === sIdx;
                const shortLbl = sec.nameZh.split(/[·•]/)[0].trim();
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setPreviewSectionIdx(sIdx);
                      const startEv = tabTimeline.sectionStartEventIdx[sIdx] ?? 0;
                      previewEvRef.current = startEv;
                      setPreviewEvIdx(startEv);
                      setPreviewEpoch((e) => e + 1);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold shrink-0 transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'zh' ? shortLbl : sec.nameEn.split('·')[0].trim()}
                  </button>
                );
              })}
            </div>

            <ScrollingTabJianpu
              events={tabTimeline.events}
              activeIdx={previewEvIdx}
              playing={previewPlaying}
              bpm={song.bpm}
              timeSig={song.timeSig}
              voice={voice}
              lang={lang}
              playEpoch={previewEpoch}
              loopRange={previewLoopRange}
              showSolfegeBar={false}
              titleZh="全曲六线谱 + 简谱（点任意音可试听并跳播）"
              titleEn="Full Song 6-Line TAB + Jianpu (Tap Any Note)"
              onSelectEvent={(idx) => {
                previewEvRef.current = idx;
                setPreviewEvIdx(idx);
                setPreviewEpoch((e) => e + 1);
                const ev = tabTimeline.events[idx];
                if (ev) {
                  guitarSynth.unlock();
                  playTabNoteEvent(ev, capo + keyShift, voice);
                  if (ev.chordName) {
                    setSelectedChord(transposeChordForKey(ev.chordName, keyShift, playKey));
                  }
                }
              }}
            />
          </section>
        )}
      </div>

      <ScoreExportModal
        song={song}
        capo={capo}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
};
