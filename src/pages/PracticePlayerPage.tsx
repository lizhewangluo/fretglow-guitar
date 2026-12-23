import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Mic,
  Repeat,
  Minus,
  Plus,
  Gauge,
  Bookmark,
  Maximize2,
  RotateCw,
  TrendingUp,
  Sun,
  Share,
  Timer,
  ChevronLeft,
  ChevronDown,
  Sliders,
  Users,
  Save,
  StickyNote,
  ListMusic,
  Sparkles,
  MoreHorizontal,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  DEFAULT_PEDAL_MAPPING,
  useApp,
  type PedalAction,
  type PedalMapping,
  type PlayerViewMode,
} from '../services/appState';
import { CURATED_SONGS, customSongToSongItem } from '../data/songs';
import { findChordByName } from '../data/chords';
import { nameToPc } from '../data/musicTheory';
import {
  cloneBandMixer,
  DEFAULT_BAND_MIXER,
  guitarSynth,
  type BackingStyle,
  type BandMixerState,
  type BandScoreTrackId,
  type CountInVoiceMode,
} from '../audio/guitarSynth';
import {
  MicPitchListener,
  hasNativeIosMic,
  openNativeIosSettings,
  type PitchReading,
} from '../audio/pitchDetector';
import { ChordDiagram } from '../components/ChordDiagram';
import { ScrollingTabJianpu } from '../components/ScrollingTabJianpu';
import { ScoreExportModal } from '../components/ScoreExportModal';
import { ChordDegreeLyricsSheet } from '../components/ChordDegreeLyricsSheet';
import { BandMixerPanel } from '../components/BandMixerPanel';
import {
  BANDENG_TRACK_DISPLAY,
  BandengTrackScoreSheet,
  buildBandengSectionCodes,
  isInstrumentalRestSection,
  type BandengFlatMeasure,
} from '../components/BandengTrackScoreSheet';
import { BandSyncRoomModal } from '../components/BandSyncRoomModal';
import {
  generateBandRoomCode,
  pullBandRoomState,
  pushBandRoomState,
  subscribeBandRoomLocal,
  type BandRoomState,
} from '../services/bandRoomApi';
import { IosListRow, IosSquircleIcon, IosSwitch } from '../components/IosPrimitives';
import {
  buildSongTabTimeline,
  playTabNoteEvent,
  resolveSectionPlayStyle,
} from '../utils/songArrangement';
import {
  chordToArabicDegree,
  COMMON_PLAY_KEYS,
  getKeyShiftSemitones,
  transposeChordForKey,
} from '../utils/musicDegree';
import { resolveSongSectionLyrics } from '../data/songLyrics';
import {
  tryRequestLandscape,
  tryUnlockOrientation,
  useViewportOrientation,
} from '../utils/screenOrientation';
import { canPopNavHistory, registerBackInterceptor } from '../utils/navHistory';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

type TopDropdownId = 'expand' | 'key' | 'bpm' | 'capo' | null;

function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PracticePlayerPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    lang,
    t,
    stats,
    user,
    voice,
    logPractice,
    chartNotationMode,
    setChartNotationMode,
    saveSongPreset,
    setMeasureNote,
    setPedalMapping,
  } = useApp();

  const song = useMemo(() => {
    const found = CURATED_SONGS.find((s) => s.id === id);
    if (found) return found;
    const custom = stats.customSongs.find((c) => c.id === id);
    if (custom) return customSongToSongItem(custom);
    return CURATED_SONGS[0];
  }, [id, stats.customSongs]);

  const savedPreset = stats.songPresets?.[song.id];
  const activeSetlistId = searchParams.get('setlist');
  const activeSetlist = useMemo(
    () => (activeSetlistId ? (stats.setlists ?? []).find((s) => s.id === activeSetlistId) ?? null : null),
    [activeSetlistId, stats.setlists]
  );
  const setlistPos = useMemo(
    () => (activeSetlist ? activeSetlist.songIds.indexOf(song.id) : -1),
    [activeSetlist, song.id]
  );
  const songMeasureNotes = stats.measureNotes?.[song.id] ?? {};
  const pedalMap: PedalMapping = stats.pedalMapping ?? DEFAULT_PEDAL_MAPPING;

  const backingStyle: BackingStyle = useMemo(() => {
    const g = `${song.genreZh} ${song.genreEn}`.toLowerCase();
    if (g.includes('摇滚') || g.includes('电吉他') || g.includes('rock') || g.includes('electric')) return 'rock';
    if (g.includes('蓝调') || g.includes('blues')) return 'blues';
    if (g.includes('爵士') || g.includes('jazz')) return 'jazz';
    return 'pop';
  }, [song.genreZh, song.genreEn]);

  const flatMeasures: BandengFlatMeasure[] = useMemo(
    () =>
      song.sections.flatMap((sec, sIdx) =>
        sec.measures.map((m) => ({
          ...m,
          sectionIdx: sIdx,
          sectionId: sec.id,
          sectionName: sec.nameZh.split(/[·•]/)[0].trim(),
          playStyle: resolveSectionPlayStyle(sec, song, sIdx),
        }))
      ),
    [song]
  );

  const sectionCodes = useMemo(() => buildBandengSectionCodes(song.sections), [song.sections]);
  const tabTimeline = useMemo(() => buildSongTabTimeline(song), [song]);

  const queryBpm = Number(searchParams.get('bpm'));
  const queryCapo = searchParams.get('capo');

  // Default to Bandeng white multi-track score + Melody (or saved preset track!)
  const resolveInitialView = (v?: PlayerViewMode): PlayerViewMode => {
    if (!v || v === 'bass' || v === 'drums' || v === 'classic') return 'bandeng';
    return v;
  };
  const resolveInitialTrack = (v?: PlayerViewMode, savedTrack?: BandScoreTrackId): BandScoreTrackId => {
    if (savedTrack) return savedTrack;
    if (v === 'bass') return 'bass';
    if (v === 'drums') return 'drums';
    if (v === 'tab') return 'guitar1';
    return 'melody';
  };

  const [viewMode, setViewMode] = useState<PlayerViewMode>(() => resolveInitialView(savedPreset?.viewMode));
  const [scoreTrack, setScoreTrack] = useState<BandScoreTrackId>(() =>
    resolveInitialTrack(savedPreset?.viewMode, savedPreset?.scoreTrack)
  );
  const [showLyricsOnSheet, setShowLyricsOnSheet] = useState(true);
  const [expandedDensity, setExpandedDensity] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<TopDropdownId>(null);

  const [playKey, setPlayKey] = useState(savedPreset?.playKey ?? song.key);
  const [bpm, setBpm] = useState(
    Number.isFinite(queryBpm) && queryBpm >= 40 && queryBpm <= 200
      ? Math.round(queryBpm)
      : savedPreset?.bpm ?? song.bpm
  );
  const [capo, setCapo] = useState(
    queryCapo !== null && Number.isFinite(Number(queryCapo))
      ? Math.max(0, Math.min(9, Math.round(Number(queryCapo))))
      : savedPreset?.capo ?? song.capo
  );
  const [playing, setPlaying] = useState(false);
  const [activeEventIdx, setActiveEventIdx] = useState(0);
  const [playEpoch, setPlayEpoch] = useState(0);

  // Bandeng Dark Multi-Track Mixer Sheet (open by default on entry for immediate Bandeng studio UX!)
  const [performanceMode, setPerformanceMode] = useState(searchParams.get('mode') === 'stage');
  const [mixerOpen, setMixerOpen] = useState(() => searchParams.get('mode') !== 'stage');
  const [bandMixer, setBandMixer] = useState<BandMixerState>(() =>
    savedPreset?.mixer ? cloneBandMixer(savedPreset.mixer) : cloneBandMixer(DEFAULT_BAND_MIXER)
  );
  const [splitClickChannel, setSplitClickChannel] = useState<boolean>(savedPreset?.splitClickChannel ?? false);
  const [countInVoice, setCountInVoice] = useState<CountInVoiceMode>(savedPreset?.countInVoice ?? 'click');
  const [btLatencyMs, setBtLatencyMs] = useState<number>(savedPreset?.btLatencyMs ?? 0);
  const [masterVol, setMasterVol] = useState<number>(() => guitarSynth.getMasterVolume());
  const [editingNoteIdx, setEditingNoteIdx] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [bandRoomOpen, setBandRoomOpen] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(() => {
    const qRoom = (searchParams.get('room') || '').trim().toUpperCase();
    return qRoom.length >= 4 ? qRoom : null;
  });
  const [roomRole, setRoomRole] = useState<'leader' | 'member' | null>(() => {
    const qRoom = (searchParams.get('room') || '').trim().toUpperCase();
    return qRoom.length >= 4 ? 'member' : null;
  });
  const [roomLeaderName, setRoomLeaderName] = useState<string>('队长');
  const roomRevRef = useRef<number>(1);
  const lastAppliedRoomRevRef = useRef<number>(0);
  const visualDelayTimersRef = useRef<number[]>([]);

  const { isLandscape } = useViewportOrientation();
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [countInLeft, setCountInLeft] = useState(0);
  const [progressiveOn, setProgressiveOn] = useState(false);
  const [progPct, setProgPct] = useState(70);
  const [progLoopsDone, setProgLoopsDone] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [pedalToast, setPedalToast] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const [adaptive, setAdaptive] = useState(false);
  const [metronomeOn, setMetronomeOn] = useState(true);
  const [guideAudioOn, setGuideAudioOn] = useState(true);
  const [loopSectionIdx, setLoopSectionIdx] = useState<number | null>(null);
  const [tipIdx, setTipIdx] = useState(0);

  const [curIdx, setCurIdx] = useState(0);
  const [beat, setBeat] = useState(0);
  const [streak, setStreak] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [lastPitch, setLastPitch] = useState<PitchReading | null>(null);
  const [barMatched, setBarMatched] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const micRef = useRef<MicPitchListener | null>(null);
  const timerRef = useRef<number | null>(null);
  const countInTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const barMatchedRef = useRef(false);
  const sessionLoggedRef = useRef(false);
  const progLoopsRef = useRef(0);
  const progPctRef = useRef(70);
  const playIdxRef = useRef(0);
  const playEventRef = useRef(0);
  const playBeatRef = useRef(0);
  const targetPcsRef = useRef<Set<number>>(new Set());
  const bpmRef = useRef(bpm);
  const capoRef = useRef(capo);
  const keyShiftRef = useRef(0);
  const voiceRef = useRef(voice);
  const metronomeOnRef = useRef(metronomeOn);
  const guideAudioOnRef = useRef(guideAudioOn);
  const adaptiveRef = useRef(adaptive);
  const micOnRef = useRef(micOn);
  const progressiveOnRef = useRef(progressiveOn);

  const keyShift = useMemo(() => getKeyShiftSemitones(song.key, playKey), [song.key, playKey]);
  const lyricsBySection = useMemo(() => resolveSongSectionLyrics(song), [song]);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { capoRef.current = capo; }, [capo]);
  useEffect(() => { keyShiftRef.current = keyShift; }, [keyShift]);
  useEffect(() => { voiceRef.current = voice; }, [voice]);
  useEffect(() => { metronomeOnRef.current = metronomeOn; }, [metronomeOn]);
  useEffect(() => { guideAudioOnRef.current = guideAudioOn; }, [guideAudioOn]);
  useEffect(() => { adaptiveRef.current = adaptive; }, [adaptive]);
  useEffect(() => { micOnRef.current = micOn; }, [micOn]);
  useEffect(() => { progressiveOnRef.current = progressiveOn; }, [progressiveOn]);

  const cur = flatMeasures[curIdx] ?? flatMeasures[0];
  const next = flatMeasures[(curIdx + 1) % flatMeasures.length];
  const curSection = song.sections[cur.sectionIdx] ?? song.sections[0];
  const curLiveChord = transposeChordForKey(cur.chord, keyShift, playKey);
  const curDegree = chordToArabicDegree(cur.chord, song.key).degree;
  const curChordObj = findChordByName(curLiveChord);

  const curBarInSectionIdx = useMemo(() => {
    const idx = curSection?.measures.findIndex((m) => m.bar === cur.bar) ?? 0;
    return Math.max(0, idx);
  }, [curSection, cur.bar]);
  const curLyricLine = lyricsBySection[curSection?.id ?? '']?.[curBarInSectionIdx] ?? '';

  // Live playback timecode (mm:ss) matching Bandeng top-right readout
  const elapsedSeconds = useMemo(() => {
    let beatsBefore = 0;
    for (let i = 0; i < curIdx; i++) {
      beatsBefore += flatMeasures[i]?.beats ?? 4;
    }
    const totalBeats = beatsBefore + beat;
    return (totalBeats * 60) / Math.max(40, bpm);
  }, [flatMeasures, curIdx, beat, bpm]);

  // Overall song progress (0..100%) for the Bandeng orange scrubber line + dot under the section bar
  const songProgressPct = useMemo(() => {
    const totalBars = Math.max(1, flatMeasures.length);
    const beatsPerBar = cur.beats || 4;
    const progress = (curIdx + (beat + 0.5) / beatsPerBar) / totalBars;
    return Math.max(4, Math.min(100, Math.round(progress * 100)));
  }, [flatMeasures.length, curIdx, beat, cur.beats]);

  const activeLoopRange = useMemo<[number, number] | null>(() => {
    if (loopSectionIdx === null) return null;
    const s = tabTimeline.sectionStartEventIdx[loopSectionIdx];
    const e = tabTimeline.sectionEndEventIdx[loopSectionIdx];
    if (s === undefined || e === undefined) return null;
    return [s, e];
  }, [loopSectionIdx, tabTimeline]);

  const tips = lang === 'zh' ? song.aiTipsZh : song.aiTipsEn;

  const targetPcs = useMemo(() => {
    const pcs = new Set<number>();
    curChordObj.frets.forEach((f, sIdx) => {
      if (f >= 0) {
        const midi = [40, 45, 50, 55, 59, 64][sIdx] + f + capo;
        pcs.add(((midi % 12) + 12) % 12);
      }
    });
    pcs.add((nameToPc(curChordObj.root) + capo) % 12);
    return pcs;
  }, [curChordObj, capo]);

  useEffect(() => {
    targetPcsRef.current = targetPcs;
  }, [targetPcs]);

  // Sync 7-Track Band Mixer, L/R Stage Split, and Master Volume into WebAudio Synth Engine
  const btLatencyRef = useRef(btLatencyMs);
  useEffect(() => {
    guitarSynth.setBandMixer(bandMixer, true);
  }, [bandMixer]);
  useEffect(() => {
    guitarSynth.setSplitClickChannel(splitClickChannel);
  }, [splitClickChannel]);
  useEffect(() => {
    btLatencyRef.current = btLatencyMs;
  }, [btLatencyMs]);
  useEffect(() => {
    guitarSynth.setMasterVolume(masterVol);
  }, [masterVol]);
  useEffect(() => {
    return () => {
      guitarSynth.resetMixerRouting();
    };
  }, []);

  // Load saved per-song Performance Preset when switching songs
  useEffect(() => {
    const qb = Number(searchParams.get('bpm'));
    const qc = searchParams.get('capo');
    const sp = stats.songPresets?.[song.id];
    setPlayKey(sp?.playKey ?? song.key);
    setBpm(
      Number.isFinite(qb) && qb >= 40 && qb <= 200
        ? Math.round(qb)
        : sp?.bpm ?? song.bpm
    );
    setCapo(
      qc !== null && Number.isFinite(Number(qc))
        ? Math.max(0, Math.min(9, Math.round(Number(qc))))
        : sp?.capo ?? song.capo
    );
    setViewMode(resolveInitialView(sp?.viewMode));
    setScoreTrack(resolveInitialTrack(sp?.viewMode, sp?.scoreTrack));
    if (sp?.mixer) setBandMixer(cloneBandMixer(sp.mixer));
    if (sp?.splitClickChannel !== undefined) setSplitClickChannel(sp.splitClickChannel);
    if (sp?.countInVoice) setCountInVoice(sp.countInVoice);
    if (sp?.btLatencyMs !== undefined) setBtLatencyMs(sp.btLatencyMs);
    playIdxRef.current = 0;
    playEventRef.current = 0;
    playBeatRef.current = 0;
    setCurIdx(0);
    setActiveEventIdx(0);
    setBeat(0);
    setPlaying(false);
    setLoopSectionIdx(null);
    setTipIdx(0);
    setOpenDropdown(null);
    setPlayEpoch((e) => e + 1);
  }, [song.id]);

  // Band Sync Room: Leader pushes state; Member listens via BroadcastChannel (0ms) + Cloud poll
  const pushLeaderRoomSnapshot = (override?: Partial<BandRoomState>) => {
    if (roomRole !== 'leader' || !roomCode) return;
    roomRevRef.current += 1;
    const payload: BandRoomState = {
      code: roomCode,
      songId: override?.songId ?? song.id,
      playing: override?.playing ?? playing,
      curIdx: override?.curIdx ?? playIdxRef.current,
      bpm: override?.bpm ?? bpm,
      playKey: override?.playKey ?? playKey,
      capo: override?.capo ?? capo,
      loopSectionIdx: override?.loopSectionIdx !== undefined ? override.loopSectionIdx : loopSectionIdx,
      leaderName: user.displayName || '队长',
      revision: roomRevRef.current,
      updatedAtMs: Date.now(),
    };
    void pushBandRoomState(payload);
  };

  useEffect(() => {
    if (roomRole !== 'leader' || !roomCode) return;
    pushLeaderRoomSnapshot();
  }, [roomRole, roomCode, song.id, playing, bpm, playKey, capo, loopSectionIdx]);

  useEffect(() => {
    if (roomRole !== 'member' || !roomCode) return;
    let active = true;
    const applyIncoming = (incoming: BandRoomState) => {
      if (!active || incoming.revision <= lastAppliedRoomRevRef.current) return;
      lastAppliedRoomRevRef.current = incoming.revision;
      setRoomLeaderName(incoming.leaderName || '队长');
      if (incoming.songId && incoming.songId !== song.id) {
        navigate(`/practice/${encodeURIComponent(incoming.songId)}?room=${encodeURIComponent(roomCode)}`, {
          replace: true,
        });
        return;
      }
      setBpm(incoming.bpm);
      setPlayKey(incoming.playKey);
      setCapo(incoming.capo);
      setLoopSectionIdx(incoming.loopSectionIdx);
      if (Math.abs(playIdxRef.current - incoming.curIdx) > 1 || !incoming.playing) {
        seekToMeasure(incoming.curIdx, false);
      }
      setPlaying(incoming.playing);
    };

    const unsubLocal = subscribeBandRoomLocal(roomCode, applyIncoming);
    const poll = async () => {
      const state = await pullBandRoomState(roomCode);
      if (state) applyIncoming(state);
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 650);
    return () => {
      active = false;
      unsubLocal();
      window.clearInterval(timer);
    };
  }, [roomRole, roomCode, song.id]);

  // Navigate to Prev / Next song inside active Gig Setlist
  const jumpSetlistSong = (delta: number) => {
    if (!activeSetlist || activeSetlist.songIds.length === 0) return;
    const curPos = activeSetlist.songIds.indexOf(song.id);
    const nextPos = ((curPos < 0 ? 0 : curPos) + delta + activeSetlist.songIds.length) % activeSetlist.songIds.length;
    const targetId = activeSetlist.songIds[nextPos];
    stopTimers();
    setPlaying(false);
    const roomSuffix = roomCode ? `&room=${encodeURIComponent(roomCode)}` : '';
    if (roomRole === 'leader' && roomCode) {
      pushLeaderRoomSnapshot({ songId: targetId, playing: false, curIdx: 0 });
    }
    navigate(`/practice/${encodeURIComponent(targetId)}?setlist=${encodeURIComponent(activeSetlist.id)}${roomSuffix}`);
  };

  // Smart C / G Beginner-Friendly Capo Recommender
  const smartBeginnerCapo = useMemo(() => {
    const origPc = nameToPc(song.key.replace(/m$/, ''));
    const isMinor = song.key.endsWith('m');
    const targetName = isMinor ? 'Am' : 'C';
    const altName = isMinor ? 'Em' : 'G';
    const targetPc = isMinor ? 9 : 0;
    const altPc = isMinor ? 4 : 7;
    const c1 = (origPc - targetPc + 12) % 12;
    const c2 = (origPc - altPc + 12) % 12;
    if (c1 <= 7 && (c1 <= c2 || c2 > 7)) {
      return { playKey: targetName, capo: c1 };
    }
    if (c2 <= 7) {
      return { playKey: altName, capo: c2 };
    }
    return { playKey: targetName, capo: Math.min(7, c1) };
  }, [song.key]);

  const handleSaveCurrentPreset = () => {
    saveSongPreset(song.id, {
      playKey,
      capo,
      bpm,
      viewMode,
      scoreTrack,
      mixer: cloneBandMixer(bandMixer),
      splitClickChannel,
      countInVoice,
      btLatencyMs,
    });
    flashPedalToast(t(`已保存《${song.title}》分轨方案`, `Saved preset for ${song.title}`));
  };

  const openNoteEditor = (mIdx: number) => {
    setEditingNoteIdx(mIdx);
    setNoteDraft(songMeasureNotes[mIdx] ?? '');
  };

  const commitMeasureNote = () => {
    if (editingNoteIdx === null) return;
    setMeasureNote(song.id, editingNoteIdx, noteDraft);
    setEditingNoteIdx(null);
    flashPedalToast(
      noteDraft.trim()
        ? t(`已保存第 ${editingNoteIdx + 1} 小节批注`, `Saved bar #${editingNoteIdx + 1} note`)
        : t(`已清除第 ${editingNoteIdx + 1} 小节批注`, `Cleared bar #${editingNoteIdx + 1} note`)
    );
  };

  const stopTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (countInTimerRef.current !== null) {
      window.clearInterval(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    visualDelayTimersRef.current.forEach((tid) => window.clearTimeout(tid));
    visualDelayTimersRef.current = [];
    setCountInLeft(0);
  };

  useEffect(() => {
    const shouldLock = playing || performanceMode;
    const navAny = navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } };
    if (shouldLock && navAny.wakeLock) {
      navAny.wakeLock
        .request('screen')
        .then((sentinel) => {
          wakeLockRef.current = sentinel;
          setWakeLockActive(true);
        })
        .catch(() => setWakeLockActive(false));
    } else if (!shouldLock && wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [playing, performanceMode]);

  const flashPedalToast = (msg: string) => {
    setPedalToast(msg);
    window.setTimeout(() => setPedalToast(null), 1600);
  };

  const seekToMeasure = (nextIdx: number, audition = false) => {
    const clamped = Math.max(0, Math.min(flatMeasures.length - 1, nextIdx));
    const evIdx = tabTimeline.measureStartEventIdx[clamped] ?? 0;
    playIdxRef.current = clamped;
    playEventRef.current = evIdx;
    playBeatRef.current = 0;
    setCurIdx(clamped);
    setActiveEventIdx(evIdx);
    setBeat(0);
    setPlayEpoch((e) => e + 1);
    if (roomRole === 'leader' && roomCode) {
      pushLeaderRoomSnapshot({ curIdx: clamped });
    }
    if (audition) {
      const m = flatMeasures[clamped];
      if (m) {
        const liveCh = transposeChordForKey(m.chord, keyShift, playKey);
        guitarSynth.strumChord(findChordByName(liveCh).frets, { capo, volume: 0.45, voice });
      }
    }
  };

  const seekToEvent = (evIdx: number) => {
    const clamped = Math.max(0, Math.min(tabTimeline.events.length - 1, evIdx));
    const ev = tabTimeline.events[clamped];
    if (!ev) return;
    const mIdx = ev.measureIndex ?? 0;
    playEventRef.current = clamped;
    playIdxRef.current = mIdx;
    setActiveEventIdx(clamped);
    setCurIdx(mIdx);
    setPlayEpoch((e) => e + 1);
    guitarSynth.unlock();
    playTabNoteEvent(ev, capo + keyShift, voice);
  };

  const stepMeasure = (delta: number) => {
    const n = (playIdxRef.current + delta + flatMeasures.length) % flatMeasures.length;
    seekToMeasure(n, true);
  };

  const toggleStartStop = () => {
    if (playing || countInLeft > 0) {
      stopTimers();
      setPlaying(false);
      return;
    }
    guitarSynth.unlock();
    if (!countInEnabled) {
      setPlaying(true);
      return;
    }
    const totalCount = cur.beats || 4;
    const beatMs = Math.round((60 / Math.max(40, bpm)) * 1000);
    let left = totalCount;
    let spokenStep = 1;
    setCountInLeft(left);
    guitarSynth.playSpokenCountIn(spokenStep, countInVoice, totalCount);
    countInTimerRef.current = window.setInterval(() => {
      left--;
      spokenStep++;
      if (left <= 0) {
        if (countInTimerRef.current !== null) {
          window.clearInterval(countInTimerRef.current);
          countInTimerRef.current = null;
        }
        setCountInLeft(0);
        setPlaying(true);
      } else {
        setCountInLeft(left);
        guitarSynth.playSpokenCountIn(spokenStep, countInVoice, totalCount);
      }
    }, beatMs);
  };

  // Bluetooth Foot Pedal + Keyboard Shortcut Dispatcher
  useEffect(() => {
    const runPedalAction = (action: PedalAction) => {
      if (action === 'play-pause') {
        toggleStartStop();
        flashPedalToast(playing ? t('踏板：暂停', 'Pedal: Pause') : t('踏板：播放', 'Pedal: Play'));
      } else if (action === 'next-measure') {
        stepMeasure(1);
        flashPedalToast(`→ m.${next.bar} ${next.chord}`);
      } else if (action === 'prev-measure') {
        stepMeasure(-1);
        const prevM = flatMeasures[(curIdx - 1 + flatMeasures.length) % flatMeasures.length];
        flashPedalToast(`← m.${prevM?.bar} ${prevM?.chord}`);
      } else if (action === 'loop-restart') {
        const startM =
          loopSectionIdx !== null
            ? Math.max(0, flatMeasures.findIndex((fm) => fm.sectionIdx === loopSectionIdx))
            : 0;
        seekToMeasure(startM, false);
        flashPedalToast(t('踏板：回到段首重来', 'Pedal: Restart Section'));
      } else if (action === 'next-song') {
        if (activeSetlist) jumpSetlistSong(1);
        else flashPedalToast(t('请从演出歌单进入以使用切歌踏板', 'Open via Setlist to skip songs'));
      } else if (action === 'vol-up') {
        const nv = Math.min(1.3, Math.round((masterVol + 0.1) * 100) / 100);
        setMasterVol(nv);
        flashPedalToast(`🔊 ${Math.round(nv * 100)}%`);
      } else if (action === 'vol-down') {
        const nv = Math.max(0.2, Math.round((masterVol - 0.1) * 100) / 100);
        setMasterVol(nv);
        flashPedalToast(`🔉 ${Math.round(nv * 100)}%`);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (openDropdown) {
          setOpenDropdown(null);
          return;
        }
        if (editingNoteIdx !== null) {
          setEditingNoteIdx(null);
          return;
        }
        if (moreSheetOpen) {
          setMoreSheetOpen(false);
          return;
        }
        if (performanceMode) {
          setPerformanceMode(false);
          return;
        }
      }
      const keyMapKey: keyof PedalMapping | null =
        e.code === 'Space'
          ? 'Space'
          : e.key === 'PageDown'
            ? 'PageDown'
            : e.key === 'PageUp'
              ? 'PageUp'
              : e.key === 'ArrowRight'
                ? 'ArrowRight'
                : e.key === 'ArrowLeft'
                  ? 'ArrowLeft'
                  : e.key === 'Enter'
                    ? 'Enter'
                    : null;

      if (keyMapKey && pedalMap[keyMapKey] !== 'none') {
        e.preventDefault();
        runPedalAction(pedalMap[keyMapKey]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cur,
    next,
    curIdx,
    flatMeasures,
    capo,
    playing,
    countInLeft,
    performanceMode,
    countInEnabled,
    countInVoice,
    bpm,
    pedalMap,
    masterVol,
    activeSetlist,
    loopSectionIdx,
    editingNoteIdx,
    openDropdown,
    moreSheetOpen,
  ]);

  const setProgressive = (nextVal: boolean) => {
    setProgressiveOn(nextVal);
    if (nextVal) {
      progPctRef.current = 70;
      progLoopsRef.current = 0;
      setProgPct(70);
      setProgLoopsDone(0);
      const startBpm = Math.max(44, Math.round(song.bpm * 0.7));
      setBpm(startBpm);
      setStatusNotice(
        t(`越练越快：70% (${startBpm} BPM) 起步，每 2 遍 +10%`, `Progressive: 70% (${startBpm} BPM)`)
      );
    } else {
      setBpm(song.bpm);
      setStatusNotice(null);
    }
  };

  const toggleMic = async (enable?: boolean) => {
    const targetState = enable !== undefined ? enable : !micOn;
    if (!targetState) {
      micRef.current?.stop();
      setMicOn(false);
      setAdaptive(false);
      setLastPitch(null);
      return;
    }
    try {
      setMicError(null);
      if (!micRef.current) micRef.current = new MicPitchListener();
      await micRef.current.start((reading) => {
        if (!reading || reading.clarity < 0.6) return;
        setLastPitch(reading);
        const pc = ((reading.midi % 12) + 12) % 12;
        if (targetPcsRef.current.has(pc)) {
          barMatchedRef.current = true;
          setBarMatched(true);
        }
      });
      setMicOn(true);
    } catch {
      setMicError(t('无法打开麦克风，请在系统权限中允许录音', 'Microphone permission denied'));
    }
  };

  useEffect(() => {
    return () => {
      stopTimers();
      micRef.current?.stop();
      tryUnlockOrientation();
    };
  }, []);

  // Real-Time 7-Track Virtual Band & Score Playback Engine
  useEffect(() => {
    if (!playing) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    const events = tabTimeline.events;
    if (events.length === 0) return;

    guitarSynth.unlock();
    let cancelled = false;

    const minEv = activeLoopRange ? activeLoopRange[0] : 0;
    const maxEv = activeLoopRange ? activeLoopRange[1] : events.length - 1;
    let cursorEv = playEventRef.current;
    if (cursorEv < minEv || cursorEv > maxEv) {
      cursorEv = minEv;
      playEventRef.current = minEv;
      const startM = events[minEv]?.measureIndex ?? 0;
      playIdxRef.current = startM;
      setActiveEventIdx(minEv);
      setCurIdx(startM);
    }
    setPlayEpoch((e) => e + 1);

    const measureBeatAccum: number[] = new Array(events.length).fill(0);
    let localBeat = 0;
    let prevM = -1;
    for (let i = 0; i < events.length; i++) {
      const mIdx = events[i].measureIndex ?? 0;
      if (mIdx !== prevM) {
        localBeat = 0;
        prevM = mIdx;
      }
      measureBeatAccum[i] = localBeat;
      localBeat += events[i].beats;
    }

    const scheduleStep = (evIdx: number) => {
      if (cancelled) return;
      const ev = events[evIdx];
      if (!ev) return;

      const mIdx = ev.measureIndex ?? 0;
      const prevMeasureIdx = playIdxRef.current;

      if (mIdx !== prevMeasureIdx && evIdx !== minEv) {
        const matched = !micOnRef.current || barMatchedRef.current;
        if (matched) {
          setStreak((s) => s + 1);
          if (adaptiveRef.current && micOnRef.current && !progressiveOnRef.current) {
            setBpm((prev) => Math.min(song.bpm + 16, prev + 2));
          }
        } else {
          setStreak(0);
          if (adaptiveRef.current && micOnRef.current && !progressiveOnRef.current) {
            setBpm((prev) => Math.max(48, prev - 4));
          }
        }
        barMatchedRef.current = false;
        setBarMatched(false);
      }

      playEventRef.current = evIdx;
      playIdxRef.current = mIdx;
      const beatInBar = measureBeatAccum[evIdx] ?? 0;
      const wholeBeat = Math.floor(beatInBar + 0.001);
      playBeatRef.current = wholeBeat;

      // Bluetooth Latency Visual Sync Compensation
      const delayVisualMs = btLatencyRef.current;
      if (delayVisualMs > 0) {
        const tid = window.setTimeout(() => {
          if (cancelled) return;
          setActiveEventIdx(evIdx);
          setCurIdx(mIdx);
          setBeat(wholeBeat);
        }, delayVisualMs);
        visualDelayTimersRef.current.push(tid);
        if (visualDelayTimersRef.current.length > 24) visualDelayTimersRef.current.shift();
      } else {
        setActiveEventIdx(evIdx);
        setCurIdx(mIdx);
        setBeat(wholeBeat);
      }

      const curBeatMs = (60 / Math.max(40, bpmRef.current)) * 1000;
      const isWholeBeat = Math.abs(beatInBar - Math.round(beatInBar)) < 0.05;
      if (isWholeBeat) {
        const beatNum0 = Math.round(beatInBar);
        if (metronomeOnRef.current) {
          guitarSynth.playMetronomeClick(beatNum0 === 0 ? 'strong' : 'normal', 'wood', 0.62);
        }
        const fm = flatMeasures[mIdx];
        if (fm) {
          const liveChStr = transposeChordForKey(fm.chord, keyShiftRef.current, playKey);
          const chMeta = findChordByName(liveChStr);
          const rootPc = (nameToPc(chMeta.root) + capoRef.current) % 12;
          const isMinor = liveChStr.includes('m') && !liveChStr.includes('maj');
          const prevFm = mIdx > 0 ? flatMeasures[mIdx - 1] : null;
          const isSecStart = beatNum0 === 0 && (!prevFm || prevFm.sectionIdx !== fm.sectionIdx);
          const secObj = song.sections[fm.sectionIdx];
          const localIdx = Math.max(0, secObj?.measures.findIndex((mm) => mm.bar === fm.bar) ?? 0);
          const barLyric = lyricsBySection[fm.sectionId]?.[localIdx] ?? fm.lyric;
          const restBar = isInstrumentalRestSection(fm.sectionId, fm.sectionName, barLyric);
          const rawMelMidi = secObj?.measures[localIdx]?.melodyMidi?.[beatNum0];
          const shiftedMelMidi =
            typeof rawMelMidi === 'number' ? rawMelMidi + keyShiftRef.current + capoRef.current : null;

          guitarSynth.playBandBeat({
            rootMidi: 48 + rootPc,
            beatInBar: beatNum0,
            beatsPerBar: fm.beats || 4,
            style: backingStyle,
            isMinor,
            isSectionStart: isSecStart,
            beatSec: curBeatMs / 1000,
            chordFrets: chMeta.frets,
            capo: capoRef.current,
            melodyNoteMidi: shiftedMelMidi,
            isRestBar: restBar,
          });
        }
      }

      if (guideAudioOnRef.current) {
        playTabNoteEvent(ev, capoRef.current + keyShiftRef.current, voiceRef.current);
      }

      const waitMs = Math.max(60, Math.round(ev.beats * curBeatMs));
      timerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        let nextEv = evIdx + 1;
        let wrappedLoop = false;
        if (nextEv > maxEv) {
          nextEv = minEv;
          wrappedLoop = true;
          if (!activeLoopRange && !sessionLoggedRef.current) {
            sessionLoggedRef.current = true;
            logPractice('warmup', 5, song.id === 'canon-c' ? 'song' : undefined);
          }
        }
        if (wrappedLoop && progressiveOnRef.current) {
          progLoopsRef.current += 1;
          setProgLoopsDone(progLoopsRef.current);
          if (progLoopsRef.current % 2 === 0 && progPctRef.current < 100) {
            const newPct = Math.min(100, progPctRef.current + 10);
            progPctRef.current = newPct;
            setProgPct(newPct);
            const newBpm = Math.round((song.bpm * newPct) / 100);
            bpmRef.current = newBpm;
            setBpm(newBpm);
            setStatusNotice(
              newPct >= 100
                ? t(`已达 100% 原速 (${newBpm} BPM)`, `Reached 100% (${newBpm} BPM)`)
                : t(`自动提速至 ${newPct}% (${newBpm} BPM)`, `Speed up to ${newPct}% (${newBpm} BPM)`)
            );
          }
        }
        scheduleStep(nextEv);
      }, waitMs);
    };

    scheduleStep(cursorEv);

    return () => {
      cancelled = true;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, activeLoopRange, tabTimeline, song.id, song.bpm, playKey, backingStyle]);

  const enterStageMode = async (preferLandscape: boolean) => {
    setPerformanceMode(true);
    setMixerOpen(false);
    setOpenDropdown(null);
    if (preferLandscape) {
      const res = await tryRequestLandscape();
      if (res === 'manual-rotate') {
        flashPedalToast(t('已进入全屏谱架 · 横握手机即可横屏看谱', 'Stage Mode active — rotate device for landscape'));
      }
    }
  };

  const exitStageMode = () => {
    setPerformanceMode(false);
    tryUnlockOrientation();
  };

  useEffect(() => {
    if (!performanceMode) return;
    return registerBackInterceptor({
      labelZh: '退出全屏',
      labelEn: 'Exit Stage',
      onBack: () => {
        setPerformanceMode(false);
        tryUnlockOrientation();
      },
    });
  }, [performanceMode]);

  const handleBack = () => {
    if (performanceMode) {
      exitStageMode();
      return;
    }
    if (canPopNavHistory()) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const handleSelectScoreTrack = (tr: BandScoreTrackId) => {
    setScoreTrack(tr);
    setViewMode('bandeng');
  };

  const keyList = useMemo(() => {
    const set = new Set<string>([song.key, ...COMMON_PLAY_KEYS, 'Bb', 'Eb']);
    return Array.from(set);
  }, [song.key]);

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-[#18191D] text-white">
      {/* ==================== 1. BANDENG DARK STUDIO TOP HEADER ==================== */}
      <header className="shrink-0 bg-[#1B1C20] safe-top border-b border-white/[0.06] z-30">
        {/* Row 1: `< Song Title` on left + `00:00` timecode & quick studio buttons on right */}
        <div className="h-11 px-2.5 sm:px-4 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="bandeng-back-btn"
            onClick={handleBack}
            className="flex items-center gap-1 min-w-0 text-white active:opacity-60 transition"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.2] shrink-0 text-[#D4D4D8]" />
            <h1 className="text-[15.5px] sm:text-[16.5px] font-semibold tracking-tight truncate">
              {song.title}
            </h1>
            {savedPreset && (
              <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold shrink-0">
                {t('已存', 'Saved')}
              </span>
            )}
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              data-testid="open-band-sync-btn"
              onClick={() => setBandRoomOpen(true)}
              title={t('乐队多端联机', 'Band Sync Room')}
              className={`h-7 px-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition active:scale-95 ${
                roomCode
                  ? 'bg-sky-500 text-white'
                  : 'bg-[#2A2C33] text-[#D4D4D8] hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{roomCode || t('联机', 'Band')}</span>
              {roomCode && <span className="sm:hidden">{roomCode}</span>}
            </button>

            <button
              type="button"
              data-testid="save-song-preset-btn"
              onClick={handleSaveCurrentPreset}
              title={t('保存本曲分轨方案', 'Save preset')}
              className="w-7 h-7 rounded-full bg-[#2A2C33] text-[#D4D4D8] hover:text-white inline-flex items-center justify-center active:scale-95"
            >
              <Save className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              title={t('导出乐谱', 'Export sheet')}
              className="w-7 h-7 rounded-full bg-[#2A2C33] text-[#D4D4D8] hover:text-white inline-flex items-center justify-center active:scale-95"
            >
              <Share className="w-3.5 h-3.5" />
            </button>

            {/* Iconic Bandeng `00:00` Top-Right Monospace Timecode */}
            <span
              data-testid="bandeng-timecode"
              className="pl-1 text-[14.5px] font-semibold font-readout tracking-tight text-white/95"
            >
              {formatTimecode(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Active Gig Setlist Strip (when launched from a Setlist) */}
        {activeSetlist && (
          <div
            data-testid="active-setlist-bar"
            className="mx-2.5 mb-2 px-2.5 py-1.5 rounded-[9px] bg-[#262830] border border-white/10 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <ListMusic className="w-3.5 h-3.5 text-[#F5A623] shrink-0" />
              <span className="text-[11.5px] font-semibold text-white truncate">{activeSetlist.name}</span>
              <span className="text-[10.5px] font-readout text-[#F5A623] shrink-0">
                {setlistPos + 1}/{activeSetlist.songIds.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => jumpSetlistSong(-1)}
                className="h-6 px-2 rounded bg-[#393C46] text-[11px] font-semibold text-white"
              >
                {t('上一首', 'Prev')}
              </button>
              <button
                type="button"
                data-testid="setlist-next-song-btn"
                onClick={() => jumpSetlistSong(1)}
                className="h-6 px-2 rounded bg-[#F5A623] text-[#18181B] text-[11px] font-bold"
              >
                {t('下一首', 'Next')}
              </button>
            </div>
          </div>
        )}

        {/* Row 2: Exact 4-Slot Bandeng Parameter Bar (`乐谱扩展` · `调式` · `速度` · `移调`) */}
        <div className="px-2.5 pb-2.5 grid grid-cols-4 gap-1.5">
          {/* 1) 乐谱扩展 */}
          <button
            type="button"
            data-testid="bandeng-expand-btn"
            onClick={() => setOpenDropdown((d) => (d === 'expand' ? null : 'expand'))}
            className={`h-8 px-1.5 rounded-[7px] text-[12px] font-medium flex items-center justify-center gap-0.5 transition active:scale-95 ${
              openDropdown === 'expand' || viewMode !== 'bandeng' || expandedDensity
                ? 'bg-[#363842] text-[#F5A623] ring-1 ring-[#F5A623]/50'
                : 'bg-[#2A2C33] text-[#A1A5B0]'
            }`}
          >
            <span className="truncate">{t('乐谱扩展', 'Score')}</span>
          </button>

          {/* 2) 调式 Key */}
          <button
            type="button"
            data-testid="bandeng-key-btn"
            onClick={() => setOpenDropdown((d) => (d === 'key' ? null : 'key'))}
            className={`h-8 px-1.5 rounded-[7px] text-[12px] font-medium flex items-center justify-center gap-1 transition active:scale-95 ${
              openDropdown === 'key'
                ? 'bg-[#363842] text-white ring-1 ring-[#F5A623]/60'
                : 'bg-[#2A2C33] text-[#D4D4D8]'
            }`}
          >
            <span className="text-[#9CA3AF]">{t('调式', 'Key')}</span>
            <span className="font-readout font-bold text-[#F5A623]">{playKey}</span>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF] shrink-0" />
          </button>

          {/* 3) 速度 BPM */}
          <button
            type="button"
            data-testid="bandeng-bpm-btn"
            onClick={() => setOpenDropdown((d) => (d === 'bpm' ? null : 'bpm'))}
            className={`h-8 px-1.5 rounded-[7px] text-[12px] font-medium flex items-center justify-center gap-1 transition active:scale-95 ${
              openDropdown === 'bpm'
                ? 'bg-[#363842] text-white ring-1 ring-[#F5A623]/60'
                : 'bg-[#2A2C33] text-[#D4D4D8]'
            }`}
          >
            <span className="text-[#9CA3AF]">{t('速度', 'BPM')}</span>
            <span className="font-readout font-bold text-[#F5A623]">{bpm}</span>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF] shrink-0" />
          </button>

          {/* 4) 移调 Capo */}
          <button
            type="button"
            data-testid="bandeng-capo-btn"
            onClick={() => setOpenDropdown((d) => (d === 'capo' ? null : 'capo'))}
            className={`h-8 px-1.5 rounded-[7px] text-[12px] font-medium flex items-center justify-center gap-1 transition active:scale-95 ${
              openDropdown === 'capo'
                ? 'bg-[#363842] text-white ring-1 ring-[#F5A623]/60'
                : 'bg-[#2A2C33] text-[#D4D4D8]'
            }`}
          >
            <span className="text-[#9CA3AF]">{t('移调', 'Capo')}</span>
            <span className="font-readout font-bold text-[#F5A623]">
              {capo > 0 ? `+${capo}` : '0'}
            </span>
            <ChevronDown className="w-3 h-3 text-[#9CA3AF] shrink-0" />
          </button>
        </div>

        {/* Inline Dropdown Tray for the 4 Top Controls */}
        {openDropdown && (
          <div
            data-testid={`bandeng-dropdown-${openDropdown}`}
            className="px-3 pb-3 pt-2 bg-[#23252C] border-t border-white/10 space-y-2.5"
          >
            {openDropdown === 'expand' && (
              <>
                <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>{t('乐谱视图模式', 'Score Layout')}</span>
                  <button
                    type="button"
                    onClick={() => setOpenDropdown(null)}
                    className="text-[#F5A623] font-semibold"
                  >
                    {t('完成', 'Done')}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'bandeng', label: t('板凳分轨谱', 'Band Chart') },
                      { id: 'tab', label: t('连续简谱+六线', 'Scrolling TAB') },
                      { id: 'lyrics', label: t('弹唱和弦歌词', 'Chord Lyrics') },
                      { id: 'fretboard', label: t('指板和弦图', 'Chord Diagram') },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setViewMode(opt.id);
                        setOpenDropdown(null);
                      }}
                      className={`h-8 px-2 rounded-[8px] text-[12px] font-semibold transition ${
                        viewMode === opt.id
                          ? 'bg-[#F5A623] text-[#18181B]'
                          : 'bg-[#32343D] text-[#E5E7EB]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setExpandedDensity((v) => !v)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold ${
                      expandedDensity ? 'bg-[#58B8B3] text-[#111317]' : 'bg-[#32343D] text-[#D4D4D8]'
                    }`}
                  >
                    {expandedDensity ? t('大字 2 小节/行', 'Large 2/row') : t('标准 4 小节/行', 'Standard 4/row')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setChartNotationMode(
                        chartNotationMode === 'chord'
                          ? 'degree'
                          : chartNotationMode === 'degree'
                            ? 'dual'
                            : 'chord'
                      )
                    }
                    className="h-7 px-2.5 rounded-full bg-[#32343D] text-[#F5A623] text-[11px] font-semibold"
                  >
                    {chartNotationMode === 'chord'
                      ? t('标记：和弦', 'Label: Chord')
                      : chartNotationMode === 'degree'
                        ? t('标记：级数', 'Label: Degree')
                        : t('标记：双显', 'Label: Dual')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLyricsOnSheet((v) => !v)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold ${
                      showLyricsOnSheet ? 'bg-[#58B8B3] text-[#111317]' : 'bg-[#32343D] text-[#D4D4D8]'
                    }`}
                  >
                    {showLyricsOnSheet ? t('歌词：开', 'Lyrics: ON') : t('歌词：关', 'Lyrics: OFF')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void enterStageMode(!isLandscape)}
                    className="h-7 px-2.5 rounded-full bg-[#32343D] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    {isLandscape ? <Maximize2 className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
                    <span>{t('全屏横屏谱架', 'Landscape Stage')}</span>
                  </button>
                </div>
              </>
            )}

            {openDropdown === 'key' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>{t(`原曲调式：${song.key} 调 · 点选实时移调`, `Original Key: ${song.key}`)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPlayKey(song.key);
                      setOpenDropdown(null);
                    }}
                    className="text-[#F5A623] font-semibold"
                  >
                    {t('还原原调', 'Reset')}
                  </button>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {keyList.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setPlayKey(k);
                        setOpenDropdown(null);
                      }}
                      className={`h-8 rounded-[7px] text-[12px] font-bold font-readout transition ${
                        playKey === k
                          ? 'bg-[#F5A623] text-[#18181B]'
                          : 'bg-[#32343D] text-[#E5E7EB]'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {openDropdown === 'bpm' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setBpm((b) => Math.max(40, b - 4))}
                    className="w-9 h-8 rounded-[7px] bg-[#32343D] text-white inline-flex items-center justify-center"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <div className="flex-1 text-center">
                    <span className="text-[18px] font-bold font-readout text-[#F5A623]">{bpm}</span>
                    <span className="text-[11px] text-[#9CA3AF] ml-1">BPM（原速 {song.bpm}）</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBpm((b) => Math.min(200, b + 4))}
                    className="w-9 h-8 rounded-[7px] bg-[#32343D] text-white inline-flex items-center justify-center"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { pct: 0.7, label: '0.7×' },
                    { pct: 0.85, label: '0.85×' },
                    { pct: 1, label: t('原速', '1.0×') },
                  ].map((sp) => {
                    const target = Math.max(40, Math.round(song.bpm * sp.pct));
                    const active = Math.abs(bpm - target) <= 2;
                    return (
                      <button
                        key={sp.pct}
                        type="button"
                        onClick={() => setBpm(target)}
                        className={`h-8 rounded-[7px] text-[11.5px] font-bold font-readout ${
                          active ? 'bg-[#F5A623] text-[#18181B]' : 'bg-[#32343D] text-[#E5E7EB]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setProgressive(!progressiveOn)}
                    className={`h-8 rounded-[7px] text-[11px] font-bold ${
                      progressiveOn ? 'bg-[#58B8B3] text-[#111317]' : 'bg-[#32343D] text-[#E5E7EB]'
                    }`}
                  >
                    {t('越练越快', 'Auto+')}
                  </button>
                </div>
              </div>
            )}

            {openDropdown === 'capo' && (
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="smart-capo-btn"
                  onClick={() => {
                    setPlayKey(smartBeginnerCapo.playKey);
                    setCapo(smartBeginnerCapo.capo);
                    setOpenDropdown(null);
                    flashPedalToast(
                      t(
                        `已套用 ${smartBeginnerCapo.playKey} 调指法 + 变调夹 ${smartBeginnerCapo.capo} 品`,
                        `Applied ${smartBeginnerCapo.playKey} + Capo ${smartBeginnerCapo.capo}`
                      )
                    );
                  }}
                  className="w-full h-8 px-3 rounded-[8px] bg-[#F5A623]/15 border border-[#F5A623]/40 text-[#F5A623] text-[11.5px] font-bold flex items-center justify-between"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t(
                        `新手推荐：${smartBeginnerCapo.playKey} 调指法 · 变调夹 ${smartBeginnerCapo.capo} 品`,
                        `Easy: ${smartBeginnerCapo.playKey} shapes · Capo ${smartBeginnerCapo.capo}`
                      )}
                    </span>
                  </span>
                  <span className="shrink-0">{t('一键套用', 'Apply')}</span>
                </button>
                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCapo(c);
                        setOpenDropdown(null);
                      }}
                      className={`h-8 rounded-[7px] text-[12px] font-bold font-readout ${
                        capo === c ? 'bg-[#F5A623] text-[#18181B]' : 'bg-[#32343D] text-[#E5E7EB]'
                      }`}
                    >
                      {c === 0 ? t('不夹 0', '0') : `+${c}`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* ==================== 2. BANDENG WHITE SECTION JUMP BAR (`In A B C Br A1 ...`) ==================== */}
      <div
        data-testid="bandeng-section-bar"
        className="shrink-0 bg-white border-b border-[#E5E7EB] relative z-20"
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-2.5 py-1.5">
          {song.sections.map((sec, sIdx) => {
            const code = sectionCodes[sIdx] ?? 'A';
            const isCurrent = cur.sectionIdx === sIdx;
            const isLooped = loopSectionIdx === sIdx;
            const firstBarIdx = flatMeasures.findIndex((m) => m.sectionIdx === sIdx);
            return (
              <button
                key={sec.id}
                type="button"
                data-testid={`bandeng-sec-${sIdx}`}
                title={`${code} · ${sec.nameZh}`}
                onClick={() => {
                  if (isCurrent) {
                    setLoopSectionIdx((prev) => (prev === sIdx ? null : sIdx));
                  } else if (firstBarIdx >= 0) {
                    seekToMeasure(firstBarIdx, false);
                  }
                }}
                className={`min-w-[36px] h-[25px] px-2.5 rounded-full text-[12px] font-bold shrink-0 inline-flex items-center justify-center gap-1 transition ${
                  isCurrent
                    ? 'bg-[#FFAE33] text-[#18181B] shadow-2xs'
                    : isLooped
                      ? 'bg-[#FEF3C7] text-[#B45309] ring-1 ring-[#F5A623]'
                      : 'text-[#3F3F46] hover:bg-[#F4F4F5]'
                }`}
              >
                {isLooped && <Repeat className="w-2.5 h-2.5 stroke-[2.5]" />}
                <span>{code}</span>
              </button>
            );
          })}
        </div>

        {/* Iconic Thin Orange Song Progress Underline + Scrubber Dot */}
        <div className="relative h-[3px] w-full bg-[#EFEFF2]">
          <div
            className="relative h-full bg-[#FF9F2E] transition-all duration-150"
            style={{ width: `${songProgressPct}%` }}
          >
            <span
              aria-hidden="true"
              className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-[7px] h-[7px] rounded-full bg-[#FF9F2E] shadow-2xs"
            />
          </div>
        </div>
      </div>

      {/* Dedicated Non-Overlapping Quick Track Switcher Bar when bottom mixer is collapsed */}
      {!mixerOpen && viewMode === 'bandeng' && (
        <div className="shrink-0 bg-white border-b border-[#EFEFF2] px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar z-20">
          {(['melody', 'guitar1', 'guitar2', 'drums', 'bass', 'keys'] as BandScoreTrackId[]).map((tr) => {
            const active = scoreTrack === tr;
            return (
              <button
                key={tr}
                type="button"
                data-testid={`quick-track-chip-${tr}`}
                onClick={() => handleSelectScoreTrack(tr)}
                className={`h-6 px-2.5 rounded-full text-[11px] font-bold shrink-0 transition ${
                  active
                    ? 'bg-[#F5A623] text-[#18181B]'
                    : 'bg-[#F4F4F5] text-[#52525B] hover:bg-[#E4E4E7]'
                }`}
              >
                {t(BANDENG_TRACK_DISPLAY[tr].zh, BANDENG_TRACK_DISPLAY[tr].en)}
              </button>
            );
          })}
        </div>
      )}

      {/* ==================== 3. MAIN WHITE MULTI-TRACK SCORE SHEET CANVAS ==================== */}
      <main
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white text-[#18181B] relative"
        onClick={() => {
          if (openDropdown) setOpenDropdown(null);
        }}
      >

        {/* Floating Status / Count-In / Pedal Toast / Mic Notice */}
        {(countInLeft > 0 || pedalToast || statusNotice || micError || songMeasureNotes[curIdx]) && (
          <div className="sticky top-2 z-20 px-3 pointer-events-none flex flex-col items-center gap-1">
            {(countInLeft > 0 || pedalToast || statusNotice) && (
              <span
                className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold shadow-md ${
                  countInLeft > 0
                    ? 'bg-[#FF9500] text-white'
                    : 'bg-[#1F2025]/92 text-white'
                }`}
              >
                {countInLeft > 0
                  ? t(`预备拍 ${countInLeft}`, `Count-In ${countInLeft}`)
                  : pedalToast || statusNotice}
              </span>
            )}
            {songMeasureNotes[curIdx] && (
              <button
                type="button"
                data-testid="active-measure-note-banner"
                onClick={() => openNoteEditor(curIdx)}
                className="pointer-events-auto px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#F5A623]/50 text-[#92400E] text-[11.5px] font-bold shadow-xs"
              >
                📝 m.{cur.bar}：{songMeasureNotes[curIdx]}
              </button>
            )}
            {micError && (
              <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11.5px] font-semibold flex items-center gap-2 shadow-xs">
                <span>{micError}</span>
                {hasNativeIosMic() && (
                  <button
                    type="button"
                    onClick={() => openNativeIosSettings()}
                    className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10.5px] font-bold"
                  >
                    {t('去设置开启', 'Settings')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Score Content by Mode */}
        {viewMode === 'bandeng' ? (
          <BandengTrackScoreSheet
            song={song}
            flatMeasures={flatMeasures}
            tabEvents={tabTimeline.events}
            sectionCodes={sectionCodes}
            scoreTrack={scoreTrack}
            activeMeasureIdx={curIdx}
            activeBeat={beat}
            playing={playing}
            playKey={playKey}
            keyShift={keyShift}
            notationMode={chartNotationMode}
            backingStyle={backingStyle}
            showLyrics={showLyricsOnSheet}
            expandedDensity={expandedDensity}
            hideHeaderTrackBadge={!mixerOpen}
            lyricsBySection={lyricsBySection}
            measureNotes={songMeasureNotes}
            onSelectMeasure={(idx) => seekToMeasure(idx, true)}
            onEditNote={openNoteEditor}
            t={t}
          />
        ) : viewMode === 'lyrics' ? (
          <div className="p-3 pb-20">
            <ChordDegreeLyricsSheet
              song={song}
              notationMode={chartNotationMode}
              onNotationModeChange={setChartNotationMode}
              playKey={playKey}
              onPlayKeyChange={setPlayKey}
              capo={capo}
              lang={lang}
              t={t}
              activeBarNumber={cur.bar}
              selectedChord={curLiveChord}
              loopSectionIdx={loopSectionIdx}
              onToggleLoopSection={(sIdx) =>
                setLoopSectionIdx((prev) => (prev === sIdx ? null : sIdx))
              }
              onSelectBar={(barNumber) => {
                const idx = flatMeasures.findIndex((fm) => fm.bar === barNumber);
                if (idx >= 0) seekToMeasure(idx, true);
              }}
              compact
            />
          </div>
        ) : viewMode === 'tab' ? (
          <div className="p-3 pb-20 space-y-2.5">
            {curLyricLine && (
              <div className="px-3 py-1.5 rounded-[10px] bg-[#F4F4F5] text-[13px] font-bold text-[#18181B] truncate">
                {curLyricLine}
              </div>
            )}
            <ScrollingTabJianpu
              events={tabTimeline.events}
              activeIdx={activeEventIdx}
              playing={playing}
              bpm={bpm}
              timeSig={song.timeSig}
              voice={voice}
              lang={lang}
              playEpoch={playEpoch}
              loopRange={activeLoopRange}
              showSolfegeBar={!performanceMode}
              titleZh={`全曲 ${flatMeasures.length} 小节 · 简谱 + 六线谱（跟着红线走）`}
              titleEn={`Full ${flatMeasures.length}-Bar Live Jianpu + 6-Line TAB`}
              onSelectEvent={seekToEvent}
            />
          </div>
        ) : (
          <div className="p-4 pb-20 flex flex-col items-center justify-center min-h-[260px]">
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-[32px] font-bold text-[#18181B] font-readout">
                {chartNotationMode === 'degree' ? curDegree : curLiveChord}
              </span>
              <span className="text-[13px] font-bold text-[#FA2D48] font-readout">
                {chartNotationMode === 'degree' ? curLiveChord : curDegree}
              </span>
              <span className="text-[12.5px] font-mono text-[#71717A]">{cur.jianpu}</span>
            </div>
            {curLyricLine && (
              <div className="text-[13px] font-semibold text-[#52525B] mb-2 text-center max-w-xs truncate">
                {curLyricLine}
              </div>
            )}
            <ChordDiagram
              name={curLiveChord}
              frets={curChordObj.frets}
              fingers={curChordObj.fingers}
              barre={curChordObj.barre}
              capo={capo}
              size="lg"
            />
          </div>
        )}

        {/* Subtle 10px bottom white fade mask so partial scrolled rows never leave 1-2px text specks */}
        <div
          aria-hidden="true"
          className="pointer-events-none sticky bottom-0 left-0 right-0 h-2.5 bg-gradient-to-t from-white to-transparent z-10"
        />
      </main>

      {/* ==================== 4. BANDENG DARK MULTI-TRACK MIXER BOTTOM SHEET ==================== */}
      {mixerOpen && !performanceMode && (
        <BandMixerPanel
          mixer={bandMixer}
          onChangeMixer={(nextM) => {
            setBandMixer(nextM);
            setMetronomeOn(!nextM.click.muted);
          }}
          activeScoreTrack={scoreTrack}
          onSelectScoreTrack={handleSelectScoreTrack}
          onClose={() => setMixerOpen(false)}
          splitClickChannel={splitClickChannel}
          onToggleSplitClick={setSplitClickChannel}
          countInVoice={countInVoice}
          onChangeCountInVoice={setCountInVoice}
          btLatencyMs={btLatencyMs}
          onChangeBtLatencyMs={setBtLatencyMs}
          masterVol={masterVol}
          onChangeMasterVol={setMasterVol}
          t={t}
        />
      )}

      {/* ==================== 5. ALWAYS-VISIBLE PINNED DARK TRANSPORT BAR ==================== */}
      <footer className="shrink-0 bg-[#1B1C20] border-t border-white/10 px-3 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom,0px))] z-30">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          {/* Left: Mixer Drawer Toggle + Mic Follow */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="toggle-band-mixer-btn"
              onClick={() => {
                setPerformanceMode(false);
                setMixerOpen((v) => !v);
              }}
              className={`h-9 px-3 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                mixerOpen
                  ? 'bg-[#58B8B3] text-[#111317]'
                  : 'bg-[#2C2E36] text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{t('分轨', 'Tracks')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdaptive(!micOn);
                void toggleMic(!micOn);
              }}
              title={t('麦克风跟弹听音', 'Mic Pitch Follow')}
              className={`h-9 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 transition active:scale-95 ${
                micOn
                  ? barMatched
                    ? 'bg-emerald-500 text-white'
                    : 'bg-sky-500 text-white'
                  : 'bg-[#2C2E36] text-[#A1A5B0]'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              {micOn && (
                <span className="font-readout text-[10.5px]">
                  {lastPitch ? `${lastPitch.noteName}${lastPitch.octave}` : `${streak}x`}
                </span>
              )}
            </button>
          </div>

          {/* Center: Reset / Prev / Play-Pause / Next */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                stopTimers();
                setPlaying(false);
                seekToMeasure(0, false);
                setStreak(0);
              }}
              aria-label={t('回到开头', 'Restart')}
              className="w-8 h-8 rounded-full text-[#A1A5B0] hover:text-white inline-flex items-center justify-center active:scale-90"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => stepMeasure(-1)}
              aria-label={t('上一小节', 'Previous bar')}
              className="w-8 h-8 rounded-full text-white inline-flex items-center justify-center active:scale-90"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              data-testid="bandeng-play-btn"
              onClick={toggleStartStop}
              aria-label={playing || countInLeft > 0 ? t('暂停', 'Pause') : t('播放', 'Play')}
              className="w-11 h-11 rounded-full bg-[#F5A623] text-[#18181B] inline-flex items-center justify-center shadow-md active:scale-95 transition"
            >
              {playing || countInLeft > 0 ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => stepMeasure(1)}
              aria-label={t('下一小节', 'Next bar')}
              className="w-8 h-8 rounded-full text-white inline-flex items-center justify-center active:scale-90"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>

          {/* Right: Section Loop + More Pro Settings */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="toggle-section-loop-btn"
              onClick={() =>
                setLoopSectionIdx((prev) => (prev === cur.sectionIdx ? null : cur.sectionIdx))
              }
              title={t('单段循环当前段落', 'Loop current section')}
              className={`h-9 px-2.5 rounded-full text-[11.5px] font-bold inline-flex items-center gap-1 transition active:scale-95 ${
                loopSectionIdx !== null
                  ? 'bg-[#F5A623] text-[#18181B]'
                  : 'bg-[#2C2E36] text-[#D4D4D8]'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {loopSectionIdx !== null ? sectionCodes[loopSectionIdx] : t('循环', 'Loop')}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-more-practice-btn"
              onClick={() => setMoreSheetOpen(true)}
              aria-label={t('更多排练设置', 'More settings')}
              className="w-9 h-9 rounded-full bg-[#2C2E36] text-[#D4D4D8] hover:text-white inline-flex items-center justify-center active:scale-95"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== MORE PRACTICE TOOLS SHEET (Pedal / Notes / Tips / Progressive / Tuner) ==================== */}
      {moreSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            data-testid="more-practice-sheet"
            className="w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-[20px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[15px] font-bold">{t('排练工具与踏板设置', 'Practice & Stage Settings')}</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="w-7 h-7 rounded-full bg-[var(--bg-soft)] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="ios-group overflow-hidden">
              <IosListRow
                icon={<IosSquircleIcon bg="#007AFF"><Timer className="w-4 h-4" /></IosSquircleIcon>}
                title={t('1·2·3·4 预备拍', 'Count-In Bar')}
                right={<IosSwitch checked={countInEnabled} onChange={setCountInEnabled} ariaLabel="预备拍" />}
              />
              <IosListRow
                icon={<IosSquircleIcon bg="#FA2D48"><TrendingUp className="w-4 h-4" /></IosSquircleIcon>}
                title={t('越练越快 (70%→100%)', 'Auto Speed-Up')}
                subtitle={
                  progressiveOn
                    ? t(`当前 ${progPct}% · 已完成 ${progLoopsDone} 遍`, `${progPct}% · ${progLoopsDone} loops`)
                    : t('每弹完 2 遍自动提速 10%', '+10% tempo every 2 loops')
                }
                right={<IosSwitch checked={progressiveOn} onChange={setProgressive} ariaLabel="越练越快" />}
              />
              <IosListRow
                icon={<IosSquircleIcon bg="#F59E0B"><StickyNote className="w-4 h-4" /></IosSquircleIcon>}
                title={t(`为当前第 ${cur.bar} 小节写批注`, `Annotate Bar #${cur.bar}`)}
                subtitle={songMeasureNotes[curIdx] || t('记录强弱、过载切换或换气提示', 'Add dynamics or pedal cue')}
                onClick={() => {
                  setMoreSheetOpen(false);
                  openNoteEditor(curIdx);
                }}
                chevron
              />
              <IosListRow
                icon={<IosSquircleIcon bg="#30B0C7"><Gauge className="w-4 h-4" /></IosSquircleIcon>}
                title={t('去琴头调音器', 'Open Headstock Tuner')}
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigate('/tools/tuner');
                }}
                chevron
              />
            </div>

            {/* Bluetooth Foot Pedal Custom Key Mapping */}
            <div className="ios-group p-3 space-y-2">
              <div className="text-[12.5px] font-bold flex items-center justify-between">
                <span>{t('蓝牙踏板键位自定义', 'Bluetooth Pedal Key Mapping')}</span>
                <span className="text-[10.5px] text-[var(--text-muted)]">
                  {wakeLockActive ? (
                    <span className="inline-flex items-center gap-0.5 text-[#FF9500]">
                      <Sun className="w-3 h-3" /> {t('屏幕常亮中', 'Awake')}
                    </span>
                  ) : (
                    t('支持翻页/切歌/音量', 'Page / Song / Vol')
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { keyName: 'PageDown', label: '右踏板 (PgDn)' },
                    { keyName: 'PageUp', label: '左踏板 (PgUp)' },
                    { keyName: 'Space', label: '中踏板 (Space)' },
                    { keyName: 'Enter', label: '确认键 (Enter)' },
                  ] as const
                ).map((slot) => (
                  <label key={slot.keyName} className="flex flex-col gap-0.5 text-[10.5px] text-[var(--text-muted)]">
                    <span className="font-semibold">{slot.label}</span>
                    <select
                      value={pedalMap[slot.keyName]}
                      onChange={(e) =>
                        setPedalMapping({
                          ...pedalMap,
                          [slot.keyName]: e.target.value as PedalAction,
                        })
                      }
                      className="h-8 px-2 rounded-[8px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[11.5px] font-semibold text-[var(--text-primary)]"
                    >
                      <option value="play-pause">{t('播放 / 暂停', 'Play / Pause')}</option>
                      <option value="next-measure">{t('下一小节', 'Next Bar')}</option>
                      <option value="prev-measure">{t('上一小节', 'Prev Bar')}</option>
                      <option value="loop-restart">{t('重播当前段', 'Restart Section')}</option>
                      <option value="next-song">{t('歌单下一首', 'Next Setlist Song')}</option>
                      <option value="vol-up">{t('主音量 +10%', 'Volume +10%')}</option>
                      <option value="vol-down">{t('主音量 -10%', 'Volume -10%')}</option>
                      <option value="none">{t('关闭', 'Disabled')}</option>
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Practice Tip Card */}
            {tips.length > 0 && (
              <button
                type="button"
                onClick={() => setTipIdx((i) => (i + 1) % tips.length)}
                className="w-full ios-group p-3 text-left flex items-start gap-2.5"
              >
                <IosSquircleIcon bg="#27272A" size="sm">
                  <Bookmark className="w-3.5 h-3.5" />
                </IosSquircleIcon>
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-semibold">
                    {t(`练琴小贴士 (${tipIdx + 1}/${tips.length} · 点此换一条)`, `Tip (${tipIdx + 1}/${tips.length})`)}
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                    {tips[tipIdx]}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== EXPORT / MEASURE NOTE / BAND SYNC MODALS ==================== */}
      <ScoreExportModal song={song} capo={capo} open={exportOpen} onClose={() => setExportOpen(false)} />

      {editingNoteIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setEditingNoteIdx(null)}
        >
          <div
            data-testid="measure-note-modal"
            className="w-full max-w-sm rounded-[20px] bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="text-[14.5px] font-bold flex items-center gap-1.5">
                <StickyNote className="w-4 h-4 text-amber-500" />
                <span>{t(`第 ${editingNoteIdx + 1} 小节演奏批注`, `Bar #${editingNoteIdx + 1} Note`)}</span>
              </div>
              <button
                type="button"
                onClick={() => setEditingNoteIdx(null)}
                className="text-[12px] text-[var(--text-muted)]"
              >
                {t('取消', 'Cancel')}
              </button>
            </div>
            <input
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              data-testid="measure-note-input"
              placeholder={t('例如：进副歌切过载 / 轻扫渐强 / 此处换气', 'e.g. Switch to overdrive / Soft strum')}
              maxLength={40}
              autoFocus
              className="w-full h-10 px-3 rounded-[10px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[13.5px] text-[var(--text-primary)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {['轻扫渐强', '进副歌切过载', '强拍重扫', '此处换气', '吉他停半拍'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNoteDraft(preset)}
                  className="px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[11px] font-semibold text-[var(--text-secondary)]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="measure-note-save-btn"
                onClick={commitMeasureNote}
                className="flex-1 h-9 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-bold"
              >
                {t('保存批注', 'Save Note')}
              </button>
              {songMeasureNotes[editingNoteIdx] && (
                <button
                  type="button"
                  onClick={() => {
                    setNoteDraft('');
                    setMeasureNote(song.id, editingNoteIdx, '');
                    setEditingNoteIdx(null);
                  }}
                  className="h-9 px-3 rounded-[10px] bg-rose-500/12 text-rose-600 text-[12px] font-bold"
                >
                  {t('清空', 'Clear')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <BandSyncRoomModal
        open={bandRoomOpen}
        onClose={() => setBandRoomOpen(false)}
        songId={song.id}
        songTitle={song.title}
        roomCode={roomCode}
        roomRole={roomRole}
        leaderName={roomLeaderName}
        onCreateRoom={() => {
          const code = generateBandRoomCode();
          roomRevRef.current = 1;
          setRoomCode(code);
          setRoomRole('leader');
          setRoomLeaderName(user.displayName || '队长');
          void pushBandRoomState({
            code,
            songId: song.id,
            playing,
            curIdx: playIdxRef.current,
            bpm,
            playKey,
            capo,
            loopSectionIdx,
            leaderName: user.displayName || '队长',
            revision: 1,
            updatedAtMs: Date.now(),
          });
          flashPedalToast(t(`乐队房间 ${code} 已开启`, `Band Room ${code} Live`));
        }}
        onJoinRoom={(code) => {
          lastAppliedRoomRevRef.current = 0;
          setRoomCode(code);
          setRoomRole('member');
          flashPedalToast(t(`已加入乐队房间 ${code}`, `Joined Band Room ${code}`));
        }}
        onLeaveRoom={() => {
          setRoomCode(null);
          setRoomRole(null);
          setBandRoomOpen(false);
          flashPedalToast(t('已退出乐队联机', 'Left Band Room'));
        }}
        t={t}
      />
    </div>
  );
};
