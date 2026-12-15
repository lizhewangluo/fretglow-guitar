import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Play, Pause, Volume2, VolumeX, Compass, RotateCcw } from 'lucide-react';
import { useApp } from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { guitarSynth } from '../audio/guitarSynth';
import { ChordDiagram } from '../components/ChordDiagram';

/**
 * Real-Time Generative Live Breakdown Player (Adaptive Studio Light & Dark Surface)
 */
export const LiveBreakdownPage: React.FC = () => {
  const { id } = useParams();
  const { lang, t, stats } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const flatMeasures = useMemo(
    () =>
      song.sections.flatMap((sec, sIdx) =>
        sec.measures.map((m) => ({
          ...m,
          sectionIdx: sIdx,
          sectionName: lang === 'zh' ? sec.nameZh : sec.nameEn,
          sectionSummary: lang === 'zh' ? sec.summaryZh : sec.summaryEn,
        }))
      ),
    [song, lang]
  );

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [beat, setBeat] = useState(0);

  const timerRef = useRef<number | null>(null);
  const mutedRef = useRef(muted);
  const flatMeasuresRef = useRef(flatMeasures);
  const capoRef = useRef(song.capo);
  const liveIdxRef = useRef(0);
  const liveBeatRef = useRef(0);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    flatMeasuresRef.current = flatMeasures;
  }, [flatMeasures]);
  useEffect(() => {
    capoRef.current = song.capo;
  }, [song.capo]);

  const stop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  };

  // Reset cleanly whenever route song ID changes
  useEffect(() => {
    stop();
    liveIdxRef.current = 0;
    liveBeatRef.current = 0;
    setIdx(0);
    setBeat(0);
  }, [song.id]);

  useEffect(() => () => stop(), []);

  const cur = flatMeasures[idx] ?? flatMeasures[0];
  const chordObj = findChordByName(cur.chord);
  const nextM = flatMeasures[(idx + 1) % flatMeasures.length];

  const playBeatAudio = (measureIdx: number, beatIdx: number) => {
    if (mutedRef.current) return;
    const m = flatMeasuresRef.current[measureIdx];
    if (!m) return;
    const ch = findChordByName(m.chord);
    if (beatIdx === 0) {
      guitarSynth.strumChord(ch.frets, { capo: capoRef.current, volume: 0.56 });
    } else if (m.melodyMidi && m.melodyMidi[beatIdx % m.melodyMidi.length]) {
      guitarSynth.playNote(m.melodyMidi[beatIdx % m.melodyMidi.length] + capoRef.current, {
        volume: 0.36,
      });
    } else {
      const activeStrings = ch.frets
        .map((f, s) => ({ f, s }))
        .filter((x) => x.f >= 0);
      const pick =
        activeStrings[activeStrings.length - 1 - (beatIdx % Math.max(1, activeStrings.length))];
      if (pick) guitarSynth.playStringFret(pick.s, pick.f + capoRef.current, { volume: 0.34 });
    }
  };

  const togglePlay = () => {
    if (playing) {
      stop();
      return;
    }
    guitarSynth.unlock();
    setPlaying(true);
    const beatMs = Math.round((60 / Math.max(60, song.bpm * 0.85)) * 1000);
    liveIdxRef.current = idx;
    liveBeatRef.current = 0;
    setBeat(0);
    playBeatAudio(liveIdxRef.current, 0);

    timerRef.current = window.setInterval(() => {
      const list = flatMeasuresRef.current;
      const barBeats = list[liveIdxRef.current]?.beats ?? 4;
      liveBeatRef.current += 1;
      if (liveBeatRef.current >= barBeats) {
        liveBeatRef.current = 0;
        liveIdxRef.current = (liveIdxRef.current + 1) % list.length;
        setIdx(liveIdxRef.current);
      }
      setBeat(liveBeatRef.current);
      playBeatAudio(liveIdxRef.current, liveBeatRef.current);
    }, beatMs);
  };

  const jumpToSection = (sectionIdx: number) => {
    const firstBar = flatMeasures.findIndex((m) => m.sectionIdx === sectionIdx);
    if (firstBar >= 0) {
      stop();
      liveIdxRef.current = firstBar;
      liveBeatRef.current = 0;
      setIdx(firstBar);
      setBeat(0);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
          <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
          {t('实时乐理生成讲解', 'Real-Time Generative Guide')}
        </span>

        <Link
          to={`/practice/${song.id}`}
          onClick={stop}
          className="px-3.5 h-8 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold inline-flex items-center active:opacity-80"
        >
          {t('立刻跟弹', 'Play Along')}
        </Link>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {song.sections.map((sec, sIdx) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => jumpToSection(sIdx)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition ${
              cur.sectionIdx === sIdx
                ? 'bg-[var(--text-primary)] text-[var(--bg-page)] border-transparent'
                : 'surface-card text-[var(--text-secondary)]'
            }`}
          >
            P{sIdx + 1} · {lang === 'zh' ? sec.nameZh.split('·')[1] ?? sec.nameZh : sec.nameEn}
          </button>
        ))}
      </div>

      {/* Adaptive Studio Stage Card (Crisp Light & Dark — Zero Neon Glow / Zero Invisible Nut) */}
      <section className="ios-group rounded-[20px] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold font-readout text-[var(--accent)] uppercase tracking-wider truncate">
              {cur.sectionName} · m.{cur.bar}/{flatMeasures.length}
            </div>
            <h1 className="text-[19px] sm:text-[21px] font-bold tracking-tight text-[var(--text-primary)] mt-0.5 truncate">
              {song.title}
            </h1>
          </div>
          <div className="flex items-center gap-1.5 shrink-0" aria-label={t('拍点指示', 'Beat indicator')}>
            {Array.from({ length: cur.beats }).map((_, b) => (
              <span
                key={b}
                className={`h-2.5 rounded-full transition-all duration-100 ${
                  playing && beat === b
                    ? 'w-5 bg-[var(--accent)]'
                    : 'w-2.5 bg-[var(--ios-fill)]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Center Visual Stage */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-[16px] bg-[var(--bg-soft)] border border-[var(--border-subtle)]">
            <ChordDiagram
              name={cur.chord}
              frets={chordObj.frets}
              fingers={chordObj.fingers}
              barre={chordObj.barre}
              capo={song.capo}
              size="lg"
            />
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-[44px] leading-none font-bold font-readout tracking-tight text-[var(--text-primary)]">
                {cur.chord}
              </span>
              <span className="px-2.5 py-0.5 rounded-[7px] bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-bold font-readout">
                {cur.roman}
              </span>
              {cur.tagZh && (
                <span className="px-2.5 py-0.5 rounded-[7px] bg-[var(--color-warn-soft)] text-[var(--color-warn)] text-[12px] font-semibold">
                  {lang === 'zh' ? cur.tagZh : cur.tagEn}
                </span>
              )}
            </div>

            <div className="p-3.5 rounded-[14px] bg-[var(--bg-soft)] space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                {t('简谱旋律引导', 'Jianpu Guide')}:{' '}
                <span className="font-readout text-[var(--text-primary)] text-[14px] font-bold ml-1">
                  {cur.jianpu}
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                {lang === 'zh' ? chordObj.feelZh : chordObj.feelEn} —{' '}
                {lang === 'zh' ? chordObj.tipZh : chordObj.tipEn}
              </p>
            </div>

            <div className="text-[12px] text-[var(--text-secondary)] flex items-center justify-between gap-3 p-3 rounded-[12px] bg-[var(--bg-soft)]/70 border border-[var(--border-subtle)]">
              <span className="truncate">{cur.sectionSummary}</span>
              <span className="shrink-0 font-bold font-readout text-[var(--accent)]">
                NEXT → {nextM.chord}
              </span>
            </div>
          </div>
        </div>

        {/* Clickable Chord Timeline Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {flatMeasures.map((m, mIdx) => (
            <button
              key={m.bar}
              type="button"
              onClick={() => {
                liveIdxRef.current = mIdx;
                liveBeatRef.current = 0;
                setIdx(mIdx);
                setBeat(0);
                if (!playing && !mutedRef.current) {
                  guitarSynth.strumChord(findChordByName(m.chord).frets, { capo: song.capo });
                }
              }}
              className={`shrink-0 px-3 py-1.5 rounded-[10px] text-[12px] font-bold font-readout transition ${
                mIdx === idx
                  ? 'bg-[var(--accent)] text-white'
                  : mIdx < idx
                    ? 'bg-[var(--color-ok-soft)] text-[var(--color-ok)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m.chord}
            </button>
          ))}
        </div>

        {/* Transport Bar */}
        <div className="pt-3 border-t border-[var(--ios-separator)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-[var(--accent)] text-white text-[13.5px] font-semibold active:scale-95 transition"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              {playing ? t('暂停讲解', 'Pause') : t('开始实时讲解', 'Start Live Guide')}
            </button>
            <button
              type="button"
              onClick={() => {
                stop();
                liveIdxRef.current = 0;
                liveBeatRef.current = 0;
                setIdx(0);
                setBeat(0);
              }}
              aria-label={t('重头播放', 'Restart')}
              className="w-10 h-10 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] inline-flex items-center justify-center hover:text-[var(--text-primary)] transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? t('取消静音', 'Unmute') : t('静音', 'Mute')}
            className="w-10 h-10 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center hover:bg-[var(--ios-fill)] transition"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[var(--accent)]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[var(--color-ok)]" />
            )}
          </button>
        </div>
      </section>
    </div>
  );
};
