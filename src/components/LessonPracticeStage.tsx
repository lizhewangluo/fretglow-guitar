import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  Volume2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';
import { findChordByName } from '../data/chords';
import { FINGER_COLORS, STRING_LABELS } from '../data/musicTheory';
import { ChordDiagram } from './ChordDiagram';
import { ScrollingTabJianpu } from './ScrollingTabJianpu';
import {
  CartoonGuitaristStage,
  type ActiveGuitarNote,
  type RightHandActionKind,
} from './CartoonGuitaristStage';
import { registerBackInterceptor } from '../utils/navHistory';
import { tryUnlockOrientation, useViewportOrientation } from '../utils/screenOrientation';
import type {
  ChordScalePreset,
  CurriculumLesson,
  FretboardDot,
  PickingPreset,
  PickingSlotToken,
  StrumPreset,
  StrumSlotCode,
  TabMelodyPreset,
  TabNoteEvent,
} from '../data/curriculumTypes';

interface LessonPracticeStageProps {
  lesson: CurriculumLesson;
}

const VOICE_OPTIONS: { value: GuitarVoice; zh: string; en: string }[] = [
  { value: 'acoustic', zh: '民谣钢弦', en: 'Acoustic' },
  { value: 'classical', zh: '古典尼龙', en: 'Classical' },
  { value: 'electric', zh: '电吉音色', en: 'Electric' },
];

/** Return lowest non-muted string index (0=6E..5=1e) for a chord */
function getBassStringIdx(frets: readonly number[]): number {
  for (let i = 0; i < 6; i++) {
    if (frets[i] !== undefined && frets[i] >= 0) return i;
  }
  return 1;
}

/** Convert standard guitar string number (6..1) to array index (0..5) */
function strNumToIdx(stringNum: 1 | 2 | 3 | 4 | 5 | 6): number {
  return 6 - stringNum;
}

function getDefaultBpm(lesson: CurriculumLesson, presetIdx: number): number {
  const ex = lesson.exercise;
  const list = ex.presets;
  const hit = list[Math.min(presetIdx, list.length - 1)];
  return hit ? hit.bpm : 72;
}

export const LessonPracticeStage: React.FC<LessonPracticeStageProps> = ({ lesson }) => {
  const { lang, t, voice } = useApp();

  const [presetIdx, setPresetIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(() => getDefaultBpm(lesson, 0));
  const [loopVoice, setLoopVoice] = useState<GuitarVoice>(lesson.recommendedVoice || voice);
  const [withClick, setWithClick] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const { isLandscape, isCompactLandscape } = useViewportOrientation();

  useEffect(() => {
    if (!focusMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFocusMode(false);
        tryUnlockOrientation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const unregisterBack = registerBackInterceptor({
      labelZh: '退出全屏',
      labelEn: 'Exit Focus',
      onBack: () => {
        setFocusMode(false);
        tryUnlockOrientation();
      },
    });
    return () => {
      unregisterBack();
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [focusMode]);

  // Live playback cursors
  const [activeBeat, setActiveBeat] = useState(0);
  const [tabIdx, setTabIdx] = useState(0);
  const [slotIdx, setSlotIdx] = useState(0);
  const [chordIdx, setChordIdx] = useState(0);
  const [litStrings, setLitStrings] = useState<number[]>([]);
  const [litNotes, setLitNotes] = useState<{ s: number; f: number; finger?: number }[]>([]);
  const [manualTapNote, setManualTapNote] = useState<{ s: number; f: number; harmonic?: 5 | 7 | 12 } | null>(null);
  const [playEpoch, setPlayEpoch] = useState(0);
  const [seekSeq, setSeekSeq] = useState(0);
  const [rightAction, setRightAction] = useState<RightHandActionKind>('idle');
  const [actionTrigger, setActionTrigger] = useState(0);
  const [pluckedStrings, setPluckedStrings] = useState<number[]>([]);
  const [teacherCueZh, setTeacherCueZh] = useState<string>('');

  const timerRef = useRef<number | null>(null);
  const stepRef = useRef(0);
  const chordIdxRef = useRef(0);
  const activeRunRef = useRef(0);
  const bpmRef = useRef(bpm);
  const loopVoiceRef = useRef(loopVoice);
  const withClickRef = useRef(withClick);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    loopVoiceRef.current = loopVoice;
  }, [loopVoice]);
  useEffect(() => {
    withClickRef.current = withClick;
  }, [withClick]);

  const stopPlayback = () => {
    activeRunRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    setActiveBeat(0);
    setLitStrings([]);
    setPluckedStrings([]);
    setRightAction('idle');
  };

  // Reset cleanly on lesson change
  useEffect(() => {
    stopPlayback();
    setPresetIdx(0);
    setBpm(getDefaultBpm(lesson, 0));
    setLoopVoice(lesson.recommendedVoice || voice);
    setTabIdx(0);
    setSlotIdx(0);
    setChordIdx(0);
    setLitNotes([]);
    setManualTapNote(null);
    setTeacherCueZh('');
  }, [lesson.id]);

  // Reset cursor & default tempo when user switches preset inside the same lesson
  useEffect(() => {
    stopPlayback();
    setBpm(getDefaultBpm(lesson, presetIdx));
    setTabIdx(0);
    setSlotIdx(0);
    setChordIdx(0);
    setLitNotes([]);
    setManualTapNote(null);
  }, [presetIdx]);

  useEffect(() => {
    return () => stopPlayback();
  }, []);

  const ex = lesson.exercise;
  const safePresetIdx = Math.min(presetIdx, ex.presets.length - 1);
  const currentPreset = ex.presets[safePresetIdx];
  const basePresetBpm = currentPreset?.bpm ?? 72;

  // Helpers to play each mode's individual events
  const fireCartoonAction = (
    action: RightHandActionKind,
    strings: number[],
    cueZh?: string
  ) => {
    setRightAction(action);
    setPluckedStrings(strings);
    if (cueZh !== undefined) setTeacherCueZh(cueZh);
    setActionTrigger((n) => n + 1);
  };

  const playTabEvent = (ev: TabNoteEvent, targetVoice: GuitarVoice) => {
    setManualTapNote(null);
    if (ev.rest || ev.notes.length === 0) {
      setLitNotes([]);
      return;
    }
    setLitNotes(ev.notes.map((n) => ({ s: n.s, f: n.f, finger: n.finger })));
    const strList = ev.notes.map((n) => n.s);
    const first = ev.notes[0];
    const actKind: RightHandActionKind =
      ev.strumDir === 'D'
        ? 'strum-down'
        : ev.strumDir === 'U'
          ? 'strum-up'
          : ev.strumDir === 'X'
            ? 'chuck'
            : ev.notes.length >= 2
              ? 'pinch'
              : first.s <= 2
                ? 'pick-bass'
                : 'pick-finger';
    const cue =
      first.f === 0
        ? `拨响 ${6 - first.s} 弦空弦（${ev.label}），左手放松～`
        : `${6 - first.s} 弦 ${first.f} 品${first.finger ? `用 ${first.finger} 指` : ''}按稳靠近品丝！`;
    fireCartoonAction(actKind, strList, cue);
    ev.notes.forEach((n, idx) => {
      if (n.harmonic) {
        guitarSynth.playHarmonic(n.s, n.harmonic, { volume: 0.72, delaySec: idx * 0.008 });
      } else {
        guitarSynth.playStringFret(n.s, n.f, {
          volume: ev.notes.length > 1 ? 0.62 : 0.72,
          voice: targetVoice,
          muted: Boolean(n.muted),
          delaySec: idx * 0.006,
        });
      }
    });
  };

  const playPickingToken = (
    token: PickingSlotToken,
    chordName: string,
    targetVoice: GuitarVoice
  ) => {
    const ch = findChordByName(chordName);
    const bassIdx = getBassStringIdx(ch.frets);
    if (token.kind === 'tie' || token.kind === 'rest') {
      setLitStrings([]);
      return;
    }
    if (token.kind === 'slap') {
      setLitStrings([0, 1, 2]);
      fireCartoonAction('slap', [0, 1, 2], `${chordName} · 大拇指轻拍低音弦打节奏！`);
      guitarSynth.playPercussiveSlap(0.68);
      return;
    }
    if (token.kind === 'bass') {
      const f = Math.max(0, ch.frets[bassIdx]);
      setLitStrings([bassIdx]);
      fireCartoonAction('pick-bass', [bassIdx], `${chordName} · 拇指 P 拨 ${6 - bassIdx} 弦根音`);
      guitarSynth.playStringFret(bassIdx, f, { volume: 0.72, voice: targetVoice });
      return;
    }
    if (token.kind === 'string') {
      const sIdx = strNumToIdx(token.stringNum);
      const f = ch.frets[sIdx] >= 0 ? ch.frets[sIdx] : 0;
      setLitStrings([sIdx]);
      fireCartoonAction(
        token.finger === 'P' ? 'pick-bass' : 'pick-finger',
        [sIdx],
        `${chordName} · ${token.finger} 指拨 ${token.stringNum} 弦`
      );
      guitarSynth.playStringFret(sIdx, f, { volume: 0.64, voice: targetVoice });
      return;
    }
    if (token.kind === 'pinch') {
      const indices = token.strings.map((st) => (st === 'bass' ? bassIdx : strNumToIdx(st)));
      setLitStrings(indices);
      fireCartoonAction('pinch', indices, `${chordName} · ${token.finger} 同时齐拨！`);
      indices.forEach((sIdx, i) => {
        const f = ch.frets[sIdx] >= 0 ? ch.frets[sIdx] : 0;
        guitarSynth.playStringFret(sIdx, f, {
          volume: 0.58,
          voice: targetVoice,
          delaySec: i * 0.007,
        });
      });
    }
  };

  const playStrumToken = (
    code: StrumSlotCode,
    chordName: string,
    preset: StrumPreset,
    targetVoice: GuitarVoice
  ) => {
    const ch = findChordByName(chordName);
    const activeStrs = ch.frets
      .map((f, s) => (f >= 0 ? s : -1))
      .filter((s) => s >= 0);
    if (code === '.' || code === '~') return;
    if (code === 'D' || code === 'D>') {
      fireCartoonAction(
        code === 'D>' ? 'strum-down-accent' : 'strum-down',
        activeStrs,
        code === 'D>' ? `${chordName} · 强拍手腕画弧果断下扫 ↓` : `${chordName} · 放松手腕自然下扫 ↓`
      );
      guitarSynth.strumChord(ch.frets, {
        direction: 'down',
        spreadSec: 0.018,
        volume: code === 'D>' ? 0.72 : 0.54,
        voice: targetVoice,
      });
    } else if (code === 'U' || code === 'U>') {
      const hiStrs = activeStrs.filter((s) => s >= 3);
      fireCartoonAction(
        code === 'U>' ? 'strum-up-accent' : 'strum-up',
        hiStrs.length > 0 ? hiStrs : activeStrs,
        `${chordName} · 轻扫高音 3 根弦回勾 ↑`
      );
      guitarSynth.strumChord(ch.frets, {
        direction: 'up',
        spreadSec: 0.014,
        volume: code === 'U>' ? 0.64 : 0.44,
        voice: targetVoice,
      });
    } else if (code === 'C') {
      fireCartoonAction('chuck', activeStrs, `${chordName} · 右手掌外侧顺势切音 ×`);
      guitarSynth.playMutedStrum(ch.frets, {
        direction: 'down',
        volume: 0.68,
        voice: targetVoice,
        style: 'chuck',
      });
    } else if (code === 'X') {
      fireCartoonAction(
        preset.palmMuteStyle ? 'palm-mute' : 'chuck',
        activeStrs.slice(0, 3),
        preset.palmMuteStyle ? `${chordName} · 掌根轻贴琴桥闷音 PM` : `${chordName} · 左手微松哑音闷扫 ×`
      );
      guitarSynth.playMutedStrum(ch.frets, {
        direction: 'down',
        volume: preset.palmMuteStyle ? 0.58 : 0.46,
        voice: targetVoice,
        style: preset.palmMuteStyle ? 'palm' : 'chuck',
      });
    } else if (code === 'S') {
      fireCartoonAction('slide', activeStrs, `顺滑推进至 ${chordName} ↗`);
      const fromCh = findChordByName(preset.slideFromChord || 'Eb9');
      guitarSynth.strumChord(fromCh.frets, {
        direction: 'down',
        spreadSec: 0.012,
        volume: 0.54,
        voice: targetVoice,
      });
      guitarSynth.strumChord(ch.frets, {
        direction: 'down',
        spreadSec: 0.014,
        delaySec: 0.065,
        volume: 0.7,
        voice: targetVoice,
      });
    } else if (code === 'B') {
      const bassIdx = getBassStringIdx(ch.frets);
      const fret = Math.max(0, ch.frets[bassIdx]);
      fireCartoonAction('pick-bass', [bassIdx], `${chordName} · 稳稳拨响 ${6 - bassIdx} 弦根音`);
      guitarSynth.playStringFret(bassIdx, fret, { volume: 0.76, voice: targetVoice });
    }
  };

  // Unified reactive playback scheduler (live refs prevent mid-drag stutter & phase resets)
  useEffect(() => {
    if (!playing || !currentPreset) return;
    const runId = ++activeRunRef.current;

    const getBeatMs = () => (60 / Math.max(44, Math.min(144, bpmRef.current))) * 1000;

    if (ex.kind === 'tab-melody') {
      const preset = currentPreset as TabMelodyPreset;
      const events = preset.events;
      if (events.length === 0) return;
      const beatsPerBar = preset.timeSig === '3/4' ? 3 : 4;
      let idx = tabIdx % events.length;
      let beatAcc = 0;

      const scheduleNext = () => {
        if (activeRunRef.current !== runId) return;
        const ev = events[idx];
        const curBeatMs = getBeatMs();
        stepRef.current = idx;
        setTabIdx(idx);
        const curBeatInt = Math.floor(beatAcc + 0.001) % beatsPerBar;
        setActiveBeat(curBeatInt);
        if (withClickRef.current) {
          if (Math.abs(beatAcc - Math.round(beatAcc)) < 0.06) {
            guitarSynth.playMetronomeClick(curBeatInt === 0 ? 'strong' : 'normal', 'wood', 0.48);
          }
          // Keep steady metronome pulse during sustained 2-4 beat notes
          const startCeil = Math.floor(beatAcc + 0.06) + 1;
          const endBeat = beatAcc + ev.beats - 0.06;
          for (let bMark = startCeil; bMark <= endBeat; bMark += 1) {
            const delaySec = ((bMark - beatAcc) * curBeatMs) / 1000;
            if (delaySec > 0.03) {
              const markBeatInt = ((Math.round(bMark) % beatsPerBar) + beatsPerBar) % beatsPerBar;
              guitarSynth.playMetronomeClick(
                markBeatInt === 0 ? 'strong' : 'normal',
                'wood',
                0.44,
                delaySec
              );
            }
          }
        }
        playTabEvent(ev, loopVoiceRef.current);
        const durMs = Math.max(95, Math.round(ev.beats * curBeatMs));
        beatAcc += ev.beats;
        idx = (idx + 1) % events.length;
        timerRef.current = window.setTimeout(scheduleNext, durMs);
      };

      scheduleNext();
      setPlayEpoch((e) => e + 1);
      return () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
    }

    if (ex.kind === 'picking-grid') {
      const preset = currentPreset as PickingPreset;
      const stepPerBeat = preset.subdivision === 16 ? 4 : 2;

      const trigger = (s: number, c: number) => {
        setSlotIdx(s);
        setChordIdx(c);
        const beatNum = Math.floor(s / stepPerBeat) % 4;
        setActiveBeat(beatNum);
        if (withClickRef.current && s % stepPerBeat === 0) {
          guitarSynth.playMetronomeClick(s === 0 ? 'strong' : 'normal', 'wood', 0.45);
        }
        playPickingToken(preset.slots[s], preset.chords[c % preset.chords.length], loopVoiceRef.current);
      };

      stepRef.current = slotIdx % preset.slots.length;
      chordIdxRef.current = chordIdx % preset.chords.length;

      const loop = () => {
        if (activeRunRef.current !== runId) return;
        trigger(stepRef.current, chordIdxRef.current);
        const slotMs = Math.max(82, Math.round(getBeatMs() / stepPerBeat));
        timerRef.current = window.setTimeout(() => {
          if (activeRunRef.current !== runId) return;
          stepRef.current = (stepRef.current + 1) % preset.slots.length;
          if (stepRef.current === 0) {
            chordIdxRef.current = (chordIdxRef.current + 1) % preset.chords.length;
          }
          loop();
        }, slotMs);
      };

      loop();
      setPlayEpoch((e) => e + 1);
      return () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
    }

    if (ex.kind === 'strum-groove') {
      const preset = currentPreset as StrumPreset;
      const stepPerBeat = preset.subdivision === 16 ? 4 : 2;

      const trigger = (s: number, c: number) => {
        setSlotIdx(s);
        setChordIdx(c);
        const beatNum = Math.floor(s / stepPerBeat) % 4;
        setActiveBeat(beatNum);
        if (withClickRef.current && s % stepPerBeat === 0) {
          guitarSynth.playMetronomeClick(s === 0 ? 'strong' : 'normal', 'wood', 0.46);
        }
        playStrumToken(
          preset.slots[s],
          preset.chords[c % preset.chords.length],
          preset,
          loopVoiceRef.current
        );
      };

      stepRef.current = slotIdx % preset.slots.length;
      chordIdxRef.current = chordIdx % preset.chords.length;

      const loop = () => {
        if (activeRunRef.current !== runId) return;
        trigger(stepRef.current, chordIdxRef.current);
        const slotMs = Math.max(80, Math.round(getBeatMs() / stepPerBeat));
        timerRef.current = window.setTimeout(() => {
          if (activeRunRef.current !== runId) return;
          stepRef.current = (stepRef.current + 1) % preset.slots.length;
          if (stepRef.current === 0) {
            chordIdxRef.current = (chordIdxRef.current + 1) % preset.chords.length;
          }
          loop();
        }, slotMs);
      };

      loop();
      setPlayEpoch((e) => e + 1);
      return () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
    }

    if (ex.kind === 'chord-scale-lab') {
      const preset = currentPreset as ChordScalePreset;
      const chords = preset.chords;
      if (chords.length === 0) return;

      const triggerBeat = (totalBeat: number) => {
        const curBeatMs = getBeatMs();
        const beatInBar = totalBeat % 4;
        const cIdx = Math.floor(totalBeat / 4) % chords.length;
        setActiveBeat(beatInBar);
        setChordIdx(cIdx);
        if (withClickRef.current) {
          guitarSynth.playMetronomeClick(beatInBar === 0 ? 'strong' : 'normal', 'wood', 0.52);
        }
        const item = chords[cIdx];
        const ch = findChordByName(item.chord);
        const activeStrs = ch.frets
          .map((f, s) => (f >= 0 ? s : -1))
          .filter((s) => s >= 0);
        if (beatInBar === 0) {
          if (item.playMode === 'arpeggio') {
            fireCartoonAction('pick-finger', activeStrs, `${item.label} · 均匀分解拨响每根弦`);
            guitarSynth.arpeggioChord(ch.frets, {
              stepSec: Math.min(0.18, (curBeatMs / 1000) * 0.36),
              volume: 0.64,
              voice: loopVoiceRef.current,
            });
          } else {
            fireCartoonAction('strum-down-accent', activeStrs, `${item.label} · 饱满下扫感受色彩`);
            guitarSynth.strumChord(ch.frets, {
              direction: 'down',
              spreadSec: 0.022,
              volume: 0.66,
              voice: loopVoiceRef.current,
            });
          }
        } else if (beatInBar === 2 && item.playMode !== 'arpeggio') {
          fireCartoonAction('strum-down', activeStrs, `${item.label} · 稳住第三拍律动`);
          guitarSynth.strumChord(ch.frets, {
            direction: 'down',
            spreadSec: 0.02,
            volume: 0.44,
            voice: loopVoiceRef.current,
          });
        } else if (beatInBar === 3 && item.playMode !== 'arpeggio') {
          fireCartoonAction('strum-up', activeStrs.slice(-3), `${item.label} · 轻扫上勾准备换和弦`);
          guitarSynth.strumChord(ch.frets, {
            direction: 'up',
            spreadSec: 0.016,
            volume: 0.35,
            voice: loopVoiceRef.current,
          });
        }
      };

      stepRef.current = chordIdx * 4;

      const loop = () => {
        if (activeRunRef.current !== runId) return;
        triggerBeat(stepRef.current);
        timerRef.current = window.setTimeout(() => {
          if (activeRunRef.current !== runId) return;
          stepRef.current += 1;
          loop();
        }, Math.round(getBeatMs()));
      };

      loop();
      setPlayEpoch((e) => e + 1);
      return () => {
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      };
    }
  }, [playing, safePresetIdx, lesson.id, seekSeq]);

  const togglePlay = () => {
    if (playing) {
      stopPlayback();
      return;
    }
    guitarSynth.unlock();
    setPlaying(true);
  };

  const totalBeatsCount =
    ex.kind === 'tab-melody' && (currentPreset as TabMelodyPreset).timeSig === '3/4' ? 3 : 4;

  // Helper to sweep scale/chord-tone dots audibly in chord-scale-lab
  const sweepDotsAudio = (dots: FretboardDot[]) => {
    guitarSynth.unlock();
    const sorted = [...dots].sort((a, b) => a.s * 24 + a.f - (b.s * 24 + b.f));
    sorted.forEach((d, idx) => {
      guitarSynth.playStringFret(d.s, d.f, {
        delaySec: idx * 0.16,
        volume: 0.62,
        voice: loopVoice,
      });
    });
  };

  const fretNumbers = useMemo(() => {
    let range: [number, number] = [0, 3];
    if (ex.kind === 'tab-melody') {
      range = (currentPreset as TabMelodyPreset).fretRange;
    } else if (ex.kind === 'chord-scale-lab' && (currentPreset as ChordScalePreset).fretRange) {
      range = (currentPreset as ChordScalePreset).fretRange!;
    }
    const arr: number[] = [];
    for (let f = range[0]; f <= range[1]; f++) arr.push(f);
    return arr;
  }, [ex.kind, currentPreset]);

  const sectionCls = focusMode
    ? 'fixed inset-0 z-50 bg-[var(--bg-page)] overflow-y-auto safe-stage flex flex-col justify-between gap-2.5'
    : 'ios-group p-3 sm:p-4 space-y-2.5 border border-[var(--accent)]/20';

  // Derive unified live left-hand fingering & active chord for XiaoYin Anime Guitarist Stage (all 42 lessons!)
  const cartoonState = useMemo((): {
    notes: ActiveGuitarNote[];
    chordName?: string;
    isBarre: boolean;
  } => {
    if (ex.kind === 'tab-melody') {
      const preset = currentPreset as TabMelodyPreset;
      const activeEv = preset.events[tabIdx] || preset.events[0];
      const notes: ActiveGuitarNote[] =
        litNotes.length > 0
          ? litNotes
          : activeEv && !activeEv.rest
            ? activeEv.notes.map((n) => ({ s: n.s, f: n.f, finger: n.finger, harmonic: n.harmonic }))
            : [];
      return { notes, chordName: activeEv?.chordName, isBarre: false };
    }
    if (ex.kind === 'picking-grid') {
      const preset = currentPreset as PickingPreset;
      const cName = preset.chords[chordIdx % preset.chords.length];
      const ch = findChordByName(cName);
      const notes: ActiveGuitarNote[] = ch.frets
        .map((f, s) => ({ s, f, finger: ch.fingers[s] || undefined }))
        .filter((n) => n.f > 0);
      return { notes, chordName: cName, isBarre: Boolean(ch.barre) };
    }
    if (ex.kind === 'strum-groove') {
      const preset = currentPreset as StrumPreset;
      const cName = preset.chords[chordIdx % preset.chords.length];
      const ch = findChordByName(cName);
      const notes: ActiveGuitarNote[] = ch.frets
        .map((f, s) => ({ s, f, finger: ch.fingers[s] || undefined }))
        .filter((n) => n.f > 0);
      return { notes, chordName: cName, isBarre: Boolean(ch.barre) };
    }
    const preset = currentPreset as ChordScalePreset;
    const item = preset.chords[chordIdx % preset.chords.length] || preset.chords[0];
    if (!item) return { notes: [], isBarre: false };
    const ch = findChordByName(item.chord);
    const notes: ActiveGuitarNote[] = ch.frets
      .map((f, s) => ({ s, f, finger: ch.fingers[s] || undefined }))
      .filter((n) => n.f > 0);
    return { notes, chordName: item.chord, isBarre: Boolean(ch.barre) };
  }, [ex.kind, currentPreset, tabIdx, litNotes, chordIdx]);

  const voiceShortLabel =
    loopVoice === 'acoustic'
      ? t('民谣', 'Acoustic')
      : loopVoice === 'classical'
        ? t('古典', 'Classical')
        : t('电琴', 'Electric');

  return (
    <section data-testid="lesson-practice-stage" data-focus={focusMode ? 'true' : 'false'} className={sectionCls}>
      <div className={focusMode ? 'space-y-2.5 flex-1 flex flex-col min-h-0' : 'space-y-2.5'}>
      {/* Compact Header + Live Beat Pulse Dots + Focus Fullscreen Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[var(--text-primary)] truncate leading-tight">
              {lang === 'zh' ? lesson.badgeTagZh : lesson.badgeTagEn}
            </div>
            {focusMode && (
              <div className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate">
                {lang === 'zh' ? lesson.titleZh : lesson.titleEn}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1" aria-label="节拍指示灯">
            {Array.from({ length: totalBeatsCount }).map((_, b) => {
              const hot = playing && activeBeat === b;
              return (
                <span
                  key={b}
                  className={`w-5 h-5 rounded-full text-[10px] font-bold inline-flex items-center justify-center transition-all ${
                    hot
                      ? b === 0
                        ? 'bg-[var(--accent)] text-white scale-110 shadow-sm'
                        : 'bg-[#FF9500] text-white scale-105'
                      : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {b + 1}
                </span>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setFocusMode((v) => {
                if (v) tryUnlockOrientation();
                return !v;
              });
            }}
            aria-label={focusMode ? t('退出全屏练琴', 'Exit focus mode') : t('全屏专注练琴', 'Focus fullscreen mode')}
            className={`h-7 px-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition active:scale-95 ${
              focusMode
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {focusMode ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span>{focusMode ? t('退出', 'Exit') : t('全屏', 'Focus')}</span>
          </button>
        </div>
      </div>

      {/* Single-Row Horizontal Scrollable Preset Pills with subtle right-edge fade */}
      {ex.presets.length > 1 && (
        <div className="relative">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-0.5 px-0.5 pr-6">
            {ex.presets.map((p, idx) => {
              const active = idx === safePresetIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetIdx(idx)}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lang === 'zh' ? p.labelZh : p.labelEn}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-[var(--bg-card)] to-transparent"
          />
        </div>
      )}

      {/* Compact One-Line Pedagogical Hint */}
      {currentPreset && !isCompactLandscape && (
        <div className="text-[11.5px] text-[var(--text-secondary)] leading-snug bg-[var(--bg-soft)]/70 rounded-[10px] px-2.5 py-1.5">
          {lang === 'zh' ? currentPreset.hintZh : currentPreset.hintEn}
        </div>
      )}

      {/* 60fps Live Anime Girl Guitar Teacher Stage ("小音老师" — synced across all 42 lessons!) */}
      <CartoonGuitaristStage
        guitarType={loopVoice}
        playing={playing}
        bpm={bpm}
        activeBeat={activeBeat}
        activeNotes={cartoonState.notes}
        pluckedStrings={pluckedStrings}
        rightAction={rightAction}
        actionTrigger={actionTrigger}
        chordName={cartoonState.chordName}
        coachCueZh={teacherCueZh || (currentPreset ? currentPreset.hintZh : undefined)}
        coachCueEn={currentPreset?.hintEn}
        isBarre={cartoonState.isBarre}
        compact={!focusMode}
        lang={lang}
        t={t}
      />

      {/* ================================================================= */}
      {/* MODE 1: TAB / SINGLE-NOTE / TECHNIQUE / FINGERSTYLE FRETBOARD     */}
      {/* Video (Hands Close-Up) -> Scrolling Jianpu -> 6-Line TAB          */}
      {/* ================================================================= */}
      {ex.kind === 'tab-melody' && (() => {
        const preset = currentPreset as TabMelodyPreset;
        const activeEv = preset.events[tabIdx] || preset.events[0];
        return (
          <div className={focusMode && isLandscape ? 'grid grid-cols-12 gap-3 items-start' : 'space-y-2'}>
            {/* Directly below the hands video: Synchronized Scrolling Jianpu (top) + 6-Line TAB (bottom)! */}
            <div className={focusMode && isLandscape ? 'col-span-7 order-2' : ''}>
              <ScrollingTabJianpu
                events={preset.events}
                activeIdx={tabIdx}
                playing={playing}
                bpm={bpm}
                timeSig={preset.timeSig}
                voice={loopVoice}
                lang={lang}
                playEpoch={playEpoch}
                manualNote={manualTapNote}
                compact={!focusMode || isCompactLandscape}
                showSolfegeBar={!playing}
                titleZh="滚动简谱 + 六线谱（红线同步）"
                titleEn="Scrolling Jianpu + 6-Line TAB"
                onSelectEvent={(idx) => {
                  guitarSynth.unlock();
                  setManualTapNote(null);
                  setTabIdx(idx);
                  playTabEvent(preset.events[idx], loopVoice);
                  if (playing) {
                    setSeekSeq((s) => s + 1);
                  }
                }}
              />
            </div>

            {/* Interactive Tap-to-Hear Fretboard (collapsible when paused on portrait so sticky play dock NEVER covers 5弦/6弦!) */}
            {(!playing || (focusMode && isLandscape)) && (
            <details
              open={focusMode && isLandscape}
              className={`${focusMode && isLandscape ? 'col-span-5 order-1' : ''} rounded-[14px] bg-slate-900 text-white px-2.5 py-2 overflow-x-auto group`}
            >
              <summary className="flex items-center justify-between text-[11px] text-slate-200 cursor-pointer list-none select-none">
                <span className="font-bold truncate">
                  {t('点开指板试听单音（演奏时自动切上方左右手特写）', 'Tap-to-Hear Fretboard (Expand)')}
                </span>
                <span className="font-bold text-cyan-300 shrink-0 ml-2">
                  {activeEv ? `${activeEv.label}${activeEv.sub ? ` · ${activeEv.sub}` : ''}` : ''} ▾
                </span>
              </summary>
              <div className="space-y-1 pt-2">
              {/* Fret Number Header */}
              <div className="flex items-center gap-1 pl-7">
                {fretNumbers.map((f) => (
                  <div
                    key={`fh-${f}`}
                    className="flex-1 min-w-[32px] text-center text-[9.5px] font-bold text-slate-400 leading-none"
                  >
                    {f === 0 ? t('空弦', 'Open') : `${f}品`}
                  </div>
                ))}
              </div>
              {/* 6 Strings (1e top -> 6E bottom, matching TAB reading!) */}
              {[5, 4, 3, 2, 1, 0].map((sIdx) => (
                <div key={`str-${sIdx}`} className="flex items-center gap-1">
                  <span className="w-6 text-[10px] font-bold text-slate-400 text-right pr-0.5 leading-none">
                    {6 - sIdx}弦
                  </span>
                  <div className="flex-1 flex items-center gap-1">
                    {fretNumbers.map((f) => {
                      const hit = litNotes.find((n) => n.s === sIdx && n.f === f);
                      const dotColor = hit?.finger
                        ? FINGER_COLORS[hit.finger]?.hex || '#FA2D48'
                        : f === 0
                          ? '#10B981'
                          : '#FA2D48';
                      return (
                        <button
                          key={`cell-${sIdx}-${f}`}
                          type="button"
                          onClick={() => {
                            guitarSynth.unlock();
                            setLitNotes([{ s: sIdx, f }]);
                            fireCartoonAction(
                              sIdx <= 2 ? 'pick-bass' : 'pick-finger',
                              [sIdx],
                              f === 0 ? `${6 - sIdx} 弦空弦示范` : `按住 ${6 - sIdx} 弦 ${f} 品`
                            );
                            if (activeEv?.tech === 'HARM' && (f === 5 || f === 7 || f === 12)) {
                              setManualTapNote({ s: sIdx, f, harmonic: f });
                              guitarSynth.playHarmonic(sIdx, f, { volume: 0.72 });
                            } else {
                              setManualTapNote({ s: sIdx, f });
                              guitarSynth.playStringFret(sIdx, f, { volume: 0.7, voice: loopVoice });
                            }
                          }}
                          className={`flex-1 min-w-[32px] h-[20px] sm:h-6 rounded-[6px] border text-[10.5px] font-extrabold flex items-center justify-center transition-none ${
                            hit
                              ? 'text-white border-white shadow-sm'
                              : f === 0
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300/75 hover:bg-emerald-500/20'
                                : 'bg-white/5 border-white/10 text-slate-500 hover:bg-white/10'
                          }`}
                          style={hit ? { backgroundColor: dotColor } : undefined}
                        >
                          {hit ? (hit.finger ? `指${hit.finger}` : f === 0 ? '空' : `${f}`) : f === 0 ? '○' : '·'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              </div>
            </details>
            )}
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* MODE 2: PICKING / ARPEGGIO / SLAP STRING-LIGHTING STAGE           */}
      {/* ================================================================= */}
      {ex.kind === 'picking-grid' && (() => {
        const preset = currentPreset as PickingPreset;
        const curChordName = preset.chords[chordIdx % preset.chords.length];
        const nextChordName = preset.chords[(chordIdx + 1) % preset.chords.length];
        const curCh = findChordByName(curChordName);
        const bassNum = 6 - getBassStringIdx(curCh.frets);
        const bassIdx = getBassStringIdx(curCh.frets);
        const stepBeats = preset.subdivision === 16 ? 0.25 : 0.5;
        const pickingEvents: TabNoteEvent[] = preset.slots.map((tok, i) => {
          const hdr = i === 0 ? { chordName: curChordName } : {};
          if (tok.kind === 'tie' || tok.kind === 'rest') {
            return { ...hdr, notes: [], label: tok.kind === 'tie' ? '~' : '0', beats: stepBeats, rest: true };
          }
          if (tok.kind === 'slap') {
            return { ...hdr, notes: [{ s: 1, f: 0, muted: true }], label: '拍', beats: stepBeats, tech: 'SLAP' };
          }
          if (tok.kind === 'bass') {
            return {
              ...hdr,
              notes: [{ s: bassIdx, f: Math.max(0, curCh.frets[bassIdx]), finger: curCh.fingers[bassIdx] || undefined }],
              label: `${bassNum}`,
              beats: stepBeats,
            };
          }
          if (tok.kind === 'string') {
            const sIdx = strNumToIdx(tok.stringNum);
            return {
              ...hdr,
              notes: [{ s: sIdx, f: Math.max(0, curCh.frets[sIdx]), finger: curCh.fingers[sIdx] || undefined }],
              label: `${tok.stringNum}`,
              beats: stepBeats,
            };
          }
          const indices = tok.strings.map((st) => (st === 'bass' ? bassIdx : strNumToIdx(st)));
          return {
            ...hdr,
            notes: indices.map((sIdx) => ({
              s: sIdx,
              f: Math.max(0, curCh.frets[sIdx]),
              finger: curCh.fingers[sIdx] || undefined,
            })),
            label: tok.label,
            beats: stepBeats,
          };
        });
        return (
          <div className="space-y-2.5">
            {/* Directly below hands video: Scrolling Jianpu (top) -> 6-Line TAB (bottom)! */}
            <ScrollingTabJianpu
              events={pickingEvents}
              activeIdx={slotIdx}
              playing={playing}
              bpm={bpm}
              timeSig="4/4"
              voice={loopVoice}
              lang={lang}
              playEpoch={playEpoch}
              compact={!focusMode}
              showSolfegeBar={!playing}
              titleZh="滚动简谱 + 分解六线谱（红线同步）"
              titleEn="Scrolling Jianpu + Picking TAB"
              onSelectEvent={(idx) => {
                guitarSynth.unlock();
                stepRef.current = idx;
                setSlotIdx(idx);
                setPlayEpoch((e) => e + 1);
                playPickingToken(preset.slots[idx], curChordName, loopVoice);
              }}
            />

            {!playing && (
            <div className="rounded-[16px] bg-[var(--bg-soft)]/80 p-3 flex flex-col sm:flex-row items-center gap-3.5">
              <ChordDiagram
                name={curCh.name}
                frets={curCh.frets}
                fingers={curCh.fingers}
                barre={curCh.barre}
                highlightStrings={litStrings}
                voice={loopVoice}
                size="sm"
                showTitle
              />
              <div className="flex-1 w-full space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {preset.chords.map((c, idx) => (
                      <button
                        key={`${c}-${idx}`}
                        type="button"
                        onClick={() => {
                          guitarSynth.unlock();
                          setChordIdx(idx);
                          chordIdxRef.current = idx;
                          const chObj = findChordByName(c);
                          guitarSynth.arpeggioChord(chObj.frets, { stepSec: 0.14, volume: 0.62, voice: loopVoice });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[12px] font-bold transition-all ${
                          idx === chordIdx % preset.chords.length
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    NEXT → <strong className="text-[var(--text-primary)]">{nextChordName}</strong>
                  </span>
                </div>

                {/* 8-Slot or 16-Slot Picking Ribbon */}
                <div
                  className={`grid gap-1.5 ${
                    preset.subdivision === 16 ? 'grid-cols-4 sm:grid-cols-8' : 'grid-cols-4 sm:grid-cols-8'
                  }`}
                >
                  {preset.slots.map((tok, idx) => {
                    const isHot = playing && slotIdx === idx;
                    let mainLbl = '·';
                    let subLbl = '';
                    if (tok.kind === 'bass') {
                      mainLbl = `${bassNum}弦`;
                      subLbl = 'P 根';
                    } else if (tok.kind === 'string') {
                      mainLbl = `${tok.stringNum}弦`;
                      subLbl = tok.finger;
                    } else if (tok.kind === 'pinch') {
                      mainLbl = tok.label;
                      subLbl = tok.finger;
                    } else if (tok.kind === 'slap') {
                      mainLbl = tok.label;
                      subLbl = '拍弦';
                    } else if (tok.kind === 'tie') {
                      mainLbl = '⌒';
                      subLbl = '延音';
                    }
                    const beatTag =
                      preset.subdivision === 8
                        ? idx % 2 === 0
                          ? `${idx / 2 + 1}`
                          : '&'
                        : ['1', 'e', '&', 'a'][idx % 4];
                    return (
                      <button
                        key={`pk-${idx}`}
                        type="button"
                        onClick={() => {
                          guitarSynth.unlock();
                          stepRef.current = idx;
                          setSlotIdx(idx);
                          setPlayEpoch((e) => e + 1);
                          playPickingToken(tok, curChordName, loopVoice);
                        }}
                        className={`py-2 px-1 rounded-[11px] border flex flex-col items-center justify-center transition-all active:scale-95 ${
                          isHot
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)] scale-105 shadow-md'
                            : tok.kind === 'tie' || tok.kind === 'rest'
                              ? 'bg-transparent border-dashed border-[var(--border-subtle)] text-[var(--text-muted)]'
                              : tok.kind === 'slap'
                                ? 'bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300'
                                : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="text-[13px] font-black leading-none">{mainLbl}</span>
                        <span
                          className={`text-[9.5px] font-bold mt-1 ${
                            isHot ? 'text-white/85' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {subLbl || beatTag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            )}
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* MODE 3: 8TH / 16TH / CHUCK / DISTORTION / FUNK STRUM GROOVE GRID  */}
      {/* ================================================================= */}
      {ex.kind === 'strum-groove' && (() => {
        const preset = currentPreset as StrumPreset;
        const curChordName = preset.chords[chordIdx % preset.chords.length];
        const curCh = findChordByName(curChordName);
        const stepBeats = 4 / preset.subdivision;
        const playable = curCh.frets
          .map((f, s) => ({ s, f, finger: curCh.fingers[s] || undefined }))
          .filter((n) => n.f >= 0);
        const fullStack = playable.length > 0 ? playable : [{ s: 0, f: 0 }];
        const highStack = playable.filter((n) => n.s >= 3);
        const upStack = highStack.length >= 2 ? highStack : fullStack.slice(-Math.min(3, fullStack.length));
        const lowStack = fullStack.slice(0, Math.min(3, fullStack.length));
        const bassNote = fullStack[0];
        const strumEvents: TabNoteEvent[] = preset.slots.map((code, idx) => {
          const header = idx === 0 ? { chordName: curChordName } : {};
          if (code === '~') return { ...header, notes: [], label: '~', beats: stepBeats, rest: true, strumDir: '~' };
          if (code === '.') return { ...header, notes: [], label: '0', beats: stepBeats, rest: true };
          if (code === 'B') return { ...header, notes: [bassNote], label: 'P', beats: stepBeats, strumDir: 'D' };
          if (code === 'S') return { ...header, notes: fullStack, label: '↗', beats: stepBeats, strumDir: 'D', tech: '滑' };
          if (code === 'C') {
            return { ...header, notes: upStack.map((n) => ({ ...n, muted: true })), label: '↓•', beats: stepBeats, strumDir: 'X', tech: '切' };
          }
          if (code === 'X') {
            const targetStack = preset.palmMuteStyle ? lowStack : upStack;
            return { ...header, notes: targetStack.map((n) => ({ ...n, muted: true })), label: '×', beats: stepBeats, strumDir: 'X', tech: preset.palmMuteStyle ? 'PM' : '哑' };
          }
          if (code === 'U' || code === 'U>') {
            return { ...header, notes: upStack, label: '↑', beats: stepBeats, strumDir: 'U', tech: code === 'U>' ? '重' : undefined };
          }
          return { ...header, notes: preset.palmMuteStyle ? lowStack : fullStack, label: '↓', beats: stepBeats, strumDir: 'D', tech: code === 'D>' ? '重' : undefined };
        });
        return (
          <div className="space-y-2.5">
            {/* Directly below hands video: Scrolling Jianpu (top) -> 6-Line Strum TAB (bottom)! */}
            <ScrollingTabJianpu
              events={strumEvents}
              activeIdx={slotIdx}
              playing={playing}
              bpm={bpm}
              timeSig="4/4"
              voice={loopVoice}
              lang={lang}
              playEpoch={playEpoch}
              compact={!focusMode}
              showSolfegeBar={false}
              titleZh="滚动简谱 + 扫弦六线谱（红线同步）"
              titleEn="Scrolling Jianpu + 6-Line Strum TAB"
              onSelectEvent={(idx) => {
                guitarSynth.unlock();
                stepRef.current = idx;
                setSlotIdx(idx);
                setPlayEpoch((e) => e + 1);
                playStrumToken(preset.slots[idx], curChordName, preset, loopVoice);
              }}
            />

            {!playing && (
            <div className="rounded-[16px] bg-[var(--bg-soft)]/80 p-3 flex flex-col sm:flex-row items-center gap-3.5">
              <ChordDiagram
                name={curCh.name}
                frets={curCh.frets}
                fingers={curCh.fingers}
                barre={curCh.barre}
                voice={loopVoice}
                size="sm"
                showTitle
              />
              <div className="flex-1 w-full space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {preset.chords.map((c, idx) => (
                    <button
                      key={`${c}-${idx}`}
                      type="button"
                      onClick={() => {
                        guitarSynth.unlock();
                        setChordIdx(idx);
                        chordIdxRef.current = idx;
                        guitarSynth.strumChord(findChordByName(c).frets, { voice: loopVoice, volume: 0.65 });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[12px] font-bold ${
                        idx === chordIdx % preset.chords.length
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                  {preset.slideFromChord && (
                    <span className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 ml-1">
                      ↗ {preset.slideFromChord}→{curChordName}
                    </span>
                  )}
                </div>

                {/* 8-Slot or 16-Slot Beat Grid */}
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {preset.slots.map((code, idx) => {
                    const isHot = playing && slotIdx === idx;
                    const subTag =
                      preset.subdivision === 8
                        ? idx % 2 === 0
                          ? `${idx / 2 + 1}`
                          : '&'
                        : `${Math.floor(idx / 4) + 1}${['', 'e', '&', 'a'][idx % 4]}`;

                    let sym = '·';
                    let tag = subTag;
                    let toneCls = 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-primary)]';
                    if (code === 'D>') {
                      sym = '↓';
                      toneCls = 'bg-rose-500/12 border-rose-500/35 text-rose-600 dark:text-rose-300';
                    } else if (code === 'D') {
                      sym = '↓';
                    } else if (code === 'U>') {
                      sym = '↑';
                      toneCls = 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300';
                    } else if (code === 'U') {
                      sym = '↑';
                    } else if (code === 'C') {
                      sym = '↓•';
                      tag = t('切', 'CHK');
                      toneCls = 'bg-rose-600/15 border-rose-500/45 text-rose-700 dark:text-rose-300';
                    } else if (code === 'X') {
                      sym = '×';
                      tag = preset.palmMuteStyle ? t('闷', 'PM') : t('哑', 'MT');
                      toneCls = 'bg-slate-500/12 border-slate-400/35 text-slate-600 dark:text-slate-300';
                    } else if (code === 'S') {
                      sym = '↗';
                      tag = t('滑', 'SLD');
                      toneCls = 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300';
                    } else if (code === 'B') {
                      sym = '●';
                      tag = t('低', 'BS');
                      toneCls = 'bg-indigo-500/15 border-indigo-500/40 text-indigo-700 dark:text-indigo-300';
                    } else if (code === '~') {
                      sym = '⌒';
                      tag = t('延', 'TIE');
                      toneCls = 'bg-emerald-500/10 border-dashed border-emerald-500/35 text-emerald-700 dark:text-emerald-300';
                    } else {
                      sym = '·';
                      toneCls = 'bg-transparent border-dashed border-[var(--border-subtle)] text-[var(--text-muted)]';
                    }

                    return (
                      <button
                        key={`st-${idx}`}
                        type="button"
                        onClick={() => {
                          guitarSynth.unlock();
                          stepRef.current = idx;
                          setSlotIdx(idx);
                          setPlayEpoch((e) => e + 1);
                          playStrumToken(code, curChordName, preset, loopVoice);
                        }}
                        className={`py-2 px-1 rounded-[10px] border flex flex-col items-center justify-center transition-all active:scale-95 ${
                          isHot
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)] scale-105 shadow-md'
                            : toneCls
                        }`}
                      >
                        <span className="text-[15px] font-black leading-none">{sym}</span>
                        <span
                          className={`text-[9.5px] font-bold mt-1 ${
                            isHot ? 'text-white/85' : 'opacity-75'
                          }`}
                        >
                          {tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            )}
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* MODE 4: CHORD PROGRESSION + INTERACTIVE SCALE / CAGED FRETBOARD   */}
      {/* ================================================================= */}
      {ex.kind === 'chord-scale-lab' && (() => {
        const preset = currentPreset as ChordScalePreset;
        const curItem = preset.chords[chordIdx % preset.chords.length] || preset.chords[0];
        const nextItem =
          preset.chords.length > 1 ? preset.chords[(chordIdx + 1) % preset.chords.length] : null;
        const curCh = curItem ? findChordByName(curItem.chord) : null;
        // Synthesize synchronized Scrolling Jianpu + 6-Line TAB directly below the hands video for chord-scale lessons!
        const chordLabEvents: TabNoteEvent[] = preset.chords.flatMap<TabNoteEvent>((item, cI) => {
          const ch = findChordByName(item.chord);
          const playable = ch.frets
            .map((f, s) => ({ s, f, finger: ch.fingers[s] || undefined }))
            .filter((n) => n.f >= 0);
          const fullStack = playable.length > 0 ? playable : [{ s: 0, f: 0 }];
          const upStack = playable.filter((n) => n.s >= 3);
          const hi = upStack.length >= 2 ? upStack : fullStack.slice(-Math.min(3, fullStack.length));
          if (item.playMode === 'arpeggio') {
            return [0, 1, 2, 3].map((bIdx) => {
              const note = fullStack[Math.min(bIdx, fullStack.length - 1)];
              return {
                chordName: bIdx === 0 ? item.chord : undefined,
                barNumber: cI + 1,
                notes: [note],
                label: bIdx === 0 ? 'P' : `${6 - note.s}`,
                beats: 1,
              };
            });
          }
          return [
            { chordName: item.chord, barNumber: cI + 1, notes: fullStack, label: '↓', beats: 2, strumDir: 'D' as const },
            { barNumber: cI + 1, notes: fullStack, label: '↓', beats: 1, strumDir: 'D' as const },
            { barNumber: cI + 1, notes: hi, label: '↑', beats: 1, strumDir: 'U' as const },
          ];
        });
        // Map active chordIdx + activeBeat into chordLabEvents index
        let chordLabActiveIdx = 0;
        let accEv = 0;
        for (let i = 0; i < preset.chords.length; i++) {
          const isArp = preset.chords[i].playMode === 'arpeggio';
          const count = isArp ? 4 : 3;
          if (i === chordIdx % preset.chords.length) {
            chordLabActiveIdx = accEv + (isArp ? activeBeat % 4 : activeBeat < 2 ? 0 : activeBeat === 2 ? 1 : 2);
            break;
          }
          accEv += count;
        }
        return (
          <div className="space-y-2.5">
            {/* Directly below hands video: Scrolling Jianpu (top) -> 6-Line TAB (bottom)! */}
            {chordLabEvents.length > 0 && (
              <ScrollingTabJianpu
                events={chordLabEvents}
                activeIdx={chordLabActiveIdx}
                playing={playing}
                bpm={bpm}
                timeSig="4/4"
                voice={loopVoice}
                lang={lang}
                playEpoch={playEpoch}
                compact={!focusMode}
                showSolfegeBar={false}
                titleZh="滚动简谱 + 和弦六线谱（红线同步）"
                titleEn="Scrolling Jianpu + Chord 6-Line TAB"
                onSelectEvent={(idx) => {
                  const targetBar = (chordLabEvents[idx]?.barNumber ?? 1) - 1;
                  const targetItem = preset.chords[targetBar];
                  if (!targetItem) return;
                  guitarSynth.unlock();
                  setChordIdx(targetBar);
                  const chObj = findChordByName(targetItem.chord);
                  const strs = chObj.frets.map((f, s) => (f >= 0 ? s : -1)).filter((s) => s >= 0);
                  fireCartoonAction('strum-down', strs, `${targetItem.label} · 点播示范`);
                  guitarSynth.strumChord(chObj.frets, { spreadSec: 0.02, volume: 0.65, voice: loopVoice });
                }}
              />
            )}

            {/* Optional Interactive Fretboard Overlay (CAGED / Scales / Intervals / Extensions — shown cleanly when paused) */}
            {!playing && preset.dots && preset.dots.length > 0 && (
              <div className="rounded-[14px] bg-slate-900 text-white px-2.5 py-2 space-y-1 overflow-x-auto">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FA2D48]" />
                      {t('根音', 'Root')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#06B6D4]" />
                      {t('和弦内音', 'Chord Tone')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                      {t('蓝调/变音', 'Blue/Alt')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" />
                      {t('延伸音', 'Ext')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => sweepDotsAudio(preset.dots!)}
                    className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white shrink-0"
                  >
                    ▶ {t('听指板音', 'Hear Dots')}
                  </button>
                </div>

                {/* Fret numbers */}
                <div className="flex items-center gap-1 pl-8">
                  {fretNumbers.map((f) => (
                    <div
                      key={`cfh-${f}`}
                      className="flex-1 min-w-[30px] text-center text-[10px] font-bold text-slate-400"
                    >
                      {f === 0 ? '空' : f}
                    </div>
                  ))}
                </div>

                {[5, 4, 3, 2, 1, 0].map((sIdx) => (
                  <div key={`cstr-${sIdx}`} className="flex items-center gap-1">
                    <span className="w-7 text-[10px] font-bold text-slate-400 text-right pr-1">
                      {STRING_LABELS[sIdx]}
                    </span>
                    <div className="flex-1 flex items-center gap-1">
                      {fretNumbers.map((f) => {
                        const dot = preset.dots!.find((d) => d.s === sIdx && d.f === f);
                        const bg =
                          dot?.role === 'root'
                            ? '#FA2D48'
                            : dot?.role === 'chord'
                              ? '#06B6D4'
                              : dot?.role === 'blue'
                                ? '#F59E0B'
                                : dot?.role === 'ext'
                                  ? '#8B5CF6'
                                  : '#475569';
                        return (
                          <button
                            key={`cdot-${sIdx}-${f}`}
                            type="button"
                            onClick={() => {
                              guitarSynth.unlock();
                              guitarSynth.playStringFret(sIdx, f, { volume: 0.7, voice: loopVoice });
                            }}
                            className={`flex-1 min-w-[30px] h-[22px] sm:h-6 rounded-[6px] border text-[10px] font-extrabold flex items-center justify-center transition-transform active:scale-90 ${
                              dot
                                ? 'text-white border-white/60 shadow-xs'
                                : 'bg-white/[0.04] border-white/[0.07] text-slate-600'
                            }`}
                            style={dot ? { backgroundColor: bg } : undefined}
                          >
                            {dot ? dot.label : '·'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Active Chord Visual + Next Preview (hidden while playing so Hands -> Jianpu -> TAB stays 1-screen!) */}
            {!playing && curCh && curItem && (
              <div className="rounded-[16px] bg-[var(--bg-soft)]/80 p-3.5 flex flex-col sm:flex-row items-center gap-4">
                <ChordDiagram
                  name={curCh.name}
                  frets={curCh.frets}
                  fingers={curCh.fingers}
                  barre={curCh.barre}
                  voice={loopVoice}
                  size="sm"
                  showTitle
                />
                <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
                  <div className="text-[11.5px] font-bold text-[var(--accent)]">
                    {playing ? t('正在节拍示范', 'NOW PLAYING') : t('点图直接听原声', 'TAP DIAGRAM TO HEAR')}
                  </div>
                  <div className="text-[16px] font-extrabold text-[var(--text-primary)]">{curItem.label}</div>
                  <div className="text-[12px] text-[var(--text-secondary)] leading-snug">
                    {lang === 'zh' ? curCh.tipZh : curCh.tipEn}
                  </div>
                  {nextItem && (
                    <div className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--text-muted)] pt-0.5">
                      <span>NEXT →</span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--bg-card)] text-[var(--text-primary)] font-bold">
                        {nextItem.chord}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Clickable Chord Pills (compact during playback so all 6 chords sit cleanly above sticky dock!) */}
            <div className="flex flex-wrap gap-1.5">
              {preset.chords.map((item, idx) => {
                const isSel = idx === chordIdx % preset.chords.length;
                return (
                  <button
                    key={`${item.chord}-${idx}`}
                    type="button"
                    onClick={() => {
                      guitarSynth.unlock();
                      setChordIdx(idx);
                      const chObj = findChordByName(item.chord);
                      if (item.playMode === 'arpeggio') {
                        guitarSynth.arpeggioChord(chObj.frets, { stepSec: 0.15, volume: 0.66, voice: loopVoice });
                      } else {
                        guitarSynth.strumChord(chObj.frets, { spreadSec: 0.022, volume: 0.68, voice: loopVoice });
                      }
                    }}
                    className={`${playing ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-[12px]'} rounded-[10px] font-bold inline-flex items-center gap-1 transition-all active:scale-95 ${
                      isSel
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ================================================================= */}
      {/* SHARED FOOTER: TEMPO SLIDER + VOICE + CLICK + MAIN PLAY BUTTON    */}
      </div>

      {/* ================================================================= */}
      {/* STICKY ONE-THUMB TRANSPORT DOCK (Play/Pause + BPM + Settings)     */}
      {/* Always visible right above the TabBar — zero scrolling to play!   */}
      {/* ================================================================= */}
      <div
        data-testid="lesson-transport-dock"
        className={
          focusMode
            ? 'shrink-0 space-y-2 pt-1'
            : 'sticky bottom-[calc(var(--tab-h)+14px+env(safe-area-inset-bottom,0px))] z-20 space-y-2 pt-1'
        }
      >
        {/* Expandable Fine-Tune Settings Tray (Tempo Presets, BPM Slider, Voice, Click) */}
        {controlsOpen && (
          <div className="am-floating-dock rounded-[16px] p-3 space-y-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[var(--text-primary)] whitespace-nowrap">
                {t('速度', 'Tempo')}: <span className="text-[var(--accent)] font-readout">{bpm} BPM</span>
              </span>
              <div className="flex items-center gap-1">
                {[
                  { label: t('慢练', 'Slow'), val: Math.max(48, basePresetBpm - 14) },
                  { label: t('标准', 'Std'), val: basePresetBpm },
                  { label: t('提速', 'Fast'), val: Math.min(136, basePresetBpm + 16) },
                ].map((pr) => (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => setBpm(pr.val)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      bpm === pr.val
                        ? 'bg-[var(--text-primary)] text-[var(--bg-card)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="range"
              min={44}
              max={140}
              step={2}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              aria-label="练琴速度 BPM"
              className="w-full accent-[var(--accent)] cursor-pointer"
            />

            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {VOICE_OPTIONS.map((vo) => (
                  <button
                    key={vo.value}
                    type="button"
                    onClick={() => setLoopVoice(vo.value)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      loopVoice === vo.value
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'zh' ? vo.zh : vo.en}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setWithClick((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  withClick
                    ? 'bg-[var(--color-ok-soft)] text-[var(--color-ok)]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                }`}
              >
                {withClick ? t('节拍声：开', 'Click: ON') : t('节拍声：关', 'Click: OFF')}
              </button>
            </div>
          </div>
        )}

        {/* Primary Single-Row Liquid-Glass Transport Bar */}
        <div className="am-floating-dock rounded-[16px] p-1.5 flex items-center gap-1.5 shadow-lg">
          <button
            type="button"
            data-testid="lesson-play-toggle"
            onClick={togglePlay}
            className={`flex-1 min-w-0 h-10 px-3 rounded-[12px] text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
              playing
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-[var(--accent)] text-white shadow-sm'
            }`}
          >
            {playing ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="truncate">{t('停止跟练', 'Stop')}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="truncate">{t('开始跟练', 'Play')}</span>
              </>
            )}
          </button>

          {/* Compact BPM Stepper (- 64 +) */}
          <div className="h-10 rounded-[12px] bg-[var(--bg-soft)] px-1 inline-flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setBpm((v) => Math.max(44, v - 4))}
              aria-label={t('降低速度', 'Decrease BPM')}
              className="w-7 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:bg-[var(--bg-card)]"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setControlsOpen((v) => !v)}
              aria-label={t('调整速度预设', 'Tempo presets')}
              className="px-1.5 h-8 rounded-[8px] flex flex-col items-center justify-center leading-none"
            >
              <span className="text-[12.5px] font-extrabold font-readout text-[var(--accent)] tabular-nums">
                {bpm}
              </span>
              <span className="text-[8.5px] font-bold text-[var(--text-muted)]">BPM</span>
            </button>
            <button
              type="button"
              onClick={() => setBpm((v) => Math.min(140, v + 4))}
              aria-label={t('提高速度', 'Increase BPM')}
              className="w-7 h-8 rounded-[8px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:bg-[var(--bg-card)]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Settings Drawer Toggle (Voice / Click / Presets) */}
          <button
            type="button"
            data-testid="lesson-controls-toggle"
            onClick={() => setControlsOpen((v) => !v)}
            aria-label={t('音色与节拍设置', 'Voice & metronome settings')}
            className={`h-10 px-2.5 rounded-[12px] inline-flex items-center gap-1 text-[11.5px] font-bold shrink-0 transition-all active:scale-95 ${
              controlsOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline sm:inline">{voiceShortLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
