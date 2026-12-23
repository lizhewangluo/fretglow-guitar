import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Mic,
  Volume2,
  Repeat,
  Minus,
  Plus,
  Gauge,
  Bookmark,
  Activity,
  Maximize2,
  RotateCw,
  TrendingUp,
  Sun,
  Share,
  Timer,
  ChevronRight,
  ChevronDown,
  Sliders,
  Users,
  Save,
  StickyNote,
  ListMusic,
  Sparkles,
  Bluetooth,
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
import { BandInstrumentScoreView } from '../components/BandInstrumentScoreView';
import { BandSyncRoomModal } from '../components/BandSyncRoomModal';
import {
  generateBandRoomCode,
  pullBandRoomState,
  pushBandRoomState,
  subscribeBandRoomLocal,
  type BandRoomState,
} from '../services/bandRoomApi';
import { IosListRow, IosSegmentedControl, IosSquircleIcon, IosSwitch } from '../components/IosPrimitives';
import {
  buildSongTabTimeline,
  PLAY_STYLE_META,
  playTabNoteEvent,
  resolveSectionPlayStyle,
} from '../utils/songArrangement';
import {
  chordToArabicDegree,
  getKeyShiftSemitones,
  transposeChordForKey,
} from '../utils/musicDegree';
import { resolveSongSectionLyrics } from '../data/songLyrics';
import {
  tryRequestLandscape,
  tryUnlockOrientation,
  useViewportOrientation,
} from '../utils/screenOrientation';
import { registerBackInterceptor } from '../utils/navHistory';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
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

  const flatMeasures = useMemo(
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

  const tabTimeline = useMemo(() => buildSongTabTimeline(song), [song]);

  const queryBpm = Number(searchParams.get('bpm'));
  const queryCapo = searchParams.get('capo');
  const [viewMode, setViewMode] = useState<PlayerViewMode>(savedPreset?.viewMode ?? 'lyrics');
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

  // Bandeng V9 Pro Studio States: 6-Track Band Mixer + L/R Split + Spoken Count-In + BT Latency + Measure Note + Band Sync Room
  const [mixerOpen, setMixerOpen] = useState(false);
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

  const [performanceMode, setPerformanceMode] = useState(searchParams.get('mode') === 'stage');
  const { isLandscape, isCompactLandscape } = useViewportOrientation();
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [countInLeft, setCountInLeft] = useState(0);
  const [progressiveOn, setProgressiveOn] = useState(false);
  const [progPct, setProgPct] = useState(70);
  const [progLoopsDone, setProgLoopsDone] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [pedalToast, setPedalToast] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [moreControlsOpen, setMoreControlsOpen] = useState(false);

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
  const curStyleMeta = PLAY_STYLE_META[cur.playStyle];
  const curLiveChord = transposeChordForKey(cur.chord, keyShift, playKey);
  const nextLiveChord = transposeChordForKey(next.chord, keyShift, playKey);
  const curDegree = chordToArabicDegree(cur.chord, song.key).degree;
  const nextDegree = chordToArabicDegree(next.chord, song.key).degree;
  const curChordObj = findChordByName(curLiveChord);
  const nextChordObj = findChordByName(nextLiveChord);

  const curBarInSectionIdx = useMemo(() => {
    const idx = curSection?.measures.findIndex((m) => m.bar === cur.bar) ?? 0;
    return Math.max(0, idx);
  }, [curSection, cur.bar]);
  const curLyricLine = lyricsBySection[curSection?.id ?? '']?.[curBarInSectionIdx] ?? '';
  const nextSectionObj = song.sections[next.sectionIdx] ?? song.sections[0];
  const nextBarInSectionIdx = Math.max(
    0,
    nextSectionObj?.measures.findIndex((m) => m.bar === next.bar) ?? 0
  );
  const nextLyricLine = lyricsBySection[nextSectionObj?.id ?? '']?.[nextBarInSectionIdx] ?? '';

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

  // Sync 6-Track Band Mixer, L/R Stage Split, and Master Volume into WebAudio Synth Engine
  const bandMixerRef = useRef(bandMixer);
  const btLatencyRef = useRef(btLatencyMs);
  useEffect(() => {
    bandMixerRef.current = bandMixer;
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
    if (sp?.viewMode) setViewMode(sp.viewMode);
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
    setPlayEpoch((e) => e + 1);
  }, [song.id]);

  // Band Sync Room: Leader pushes state changes; Member listens via BroadcastChannel (0ms) + Cloud poll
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

  // Smart C / G Beginner-Friendly Capo Recommender (Bandeng V9 convenience!)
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
      mixer: cloneBandMixer(bandMixer),
      splitClickChannel,
      countInVoice,
      btLatencyMs,
    });
    flashPedalToast(t(`已保存《${song.title}》专属方案`, `Saved preset for ${song.title}`));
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
    visualDelayTimersRef.current.forEach((id) => window.clearTimeout(id));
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
        if (activeSetlist) {
          jumpSetlistSong(1);
        } else {
          flashPedalToast(t('请从演出歌单进入以使用切歌踏板', 'Open via Setlist to skip songs'));
        }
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
        if (editingNoteIdx !== null) {
          setEditingNoteIdx(null);
          return;
        }
        if (performanceMode) {
          setPerformanceMode(false);
          return;
        }
      }

      if (e.code === 'Space' && e.shiftKey) {
        e.preventDefault();
        stopTimers();
        setPlaying(false);
        flashPedalToast(t(`已定格在第 ${cur.bar} 小节 (${cur.chord})`, `Frozen on m.${cur.bar} (${cur.chord})`));
        return;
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
  }, [cur, next, curIdx, flatMeasures, capo, playing, countInLeft, performanceMode, countInEnabled, countInVoice, bpm, pedalMap, masterVol, activeSetlist, loopSectionIdx, editingNoteIdx]);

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
        t(`越练越快已开启：70% (${startBpm} BPM) 起步，每 2 遍自动 +10%`, `Progressive Mode: 70% (${startBpm} BPM), +10% every 2 loops`)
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
    };
  }, []);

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
            setBpm((prev) => {
              const nextBpm = Math.min(song.bpm + 16, prev + 2);
              if (nextBpm !== prev) setStatusNotice(t('稳住了，自适应 +2 BPM', 'Locked in, +2 BPM'));
              return nextBpm;
            });
          }
        } else {
          setStreak(0);
          if (adaptiveRef.current && micOnRef.current && !progressiveOnRef.current) {
            setBpm((prev) => {
              const nextBpm = Math.max(48, prev - 4);
              setStatusNotice(t('检测到停顿，自动降速 -4 BPM', 'Easing -4 BPM'));
              return nextBpm;
            });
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

      // Apply Bluetooth Audio Latency Compensation to visual playhead so wireless speakers lock to cursor!
      const delayVisualMs = btLatencyRef.current;
      if (delayVisualMs > 0) {
        const tid = window.setTimeout(() => {
          if (cancelled) return;
          setActiveEventIdx(evIdx);
          setCurIdx(mIdx);
          setBeat(wholeBeat);
        }, delayVisualMs);
        visualDelayTimersRef.current.push(tid);
        if (visualDelayTimersRef.current.length > 24) {
          visualDelayTimersRef.current.shift();
        }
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
        // Drive 6-Track Virtual Band Backing (Drums + Bass + Rhodes Keys + Melody Guide)!
        const fm = flatMeasures[mIdx];
        if (fm) {
          const liveChStr = transposeChordForKey(fm.chord, keyShiftRef.current, playKey);
          const chMeta = findChordByName(liveChStr);
          const rootPc = (nameToPc(chMeta.root) + capoRef.current) % 12;
          const isMinor = liveChStr.includes('m') && !liveChStr.includes('maj');
          const prevFm = mIdx > 0 ? flatMeasures[mIdx - 1] : null;
          const isSecStart = beatNum0 === 0 && (!prevFm || prevFm.sectionIdx !== fm.sectionIdx);
          guitarSynth.playBandBeat({
            rootMidi: 48 + rootPc,
            beatInBar: beatNum0,
            beatsPerBar: fm.beats || 4,
            style: backingStyle,
            isMinor,
            isSectionStart: isSecStart,
            beatSec: curBeatMs / 1000,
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
                ? t(`已达 100% 原速 (${newBpm} BPM)`, `Reached 100% speed (${newBpm} BPM)`)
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
  }, [playing, activeLoopRange, tabTimeline, song.id, song.bpm]);

  const upcomingBars = useMemo(() => {
    return [0, 1, 2, 3].map((offset) => flatMeasures[(curIdx + offset) % flatMeasures.length]);
  }, [flatMeasures, curIdx]);

  useEffect(() => {
    return () => {
      tryUnlockOrientation();
    };
  }, []);

  const enterStageMode = async (preferLandscape: boolean) => {
    setPerformanceMode(true);
    if (preferLandscape) {
      const res = await tryRequestLandscape();
      if (res === 'manual-rotate') {
        setStatusNotice(
          t(
            '已进入全屏谱架 · 横握手机或平板即可自动全宽横屏',
            'Stage mode active — rotate your device horizontally for wide TAB view'
          )
        );
        window.setTimeout(() => setStatusNotice(null), 3600);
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

  const wrapperCls = performanceMode
    ? `fixed inset-0 z-50 bg-[var(--bg-page)] overflow-y-auto safe-stage flex flex-col justify-between ${
        isCompactLandscape ? 'gap-2' : 'gap-3 sm:gap-4'
      }`
    : 'space-y-4';

  return (
    <div className={wrapperCls}>
      {/* Active Gig Setlist Bar (Bandeng Setlist Live Switcher) */}
      {activeSetlist && (
        <div
          data-testid="active-setlist-bar"
          className="ios-group px-3 py-2 flex items-center justify-between gap-2 bg-gradient-to-r from-[var(--accent-soft)] via-[var(--bg-card)] to-[var(--bg-card)] border border-[var(--accent)]/25"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ListMusic className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
              {activeSetlist.name}
            </span>
            <span className="text-[11px] font-readout font-bold text-[var(--accent)] shrink-0">
              {setlistPos + 1}/{activeSetlist.songIds.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => jumpSetlistSong(-1)}
              className="h-7 px-2.5 rounded-full bg-[var(--bg-soft)] text-[11.5px] font-bold text-[var(--text-primary)] active:scale-95"
            >
              {t('上一首', 'Prev')}
            </button>
            <button
              type="button"
              data-testid="setlist-next-song-btn"
              onClick={() => jumpSetlistSong(1)}
              className="h-7 px-2.5 rounded-full bg-[var(--accent)] text-white text-[11.5px] font-bold active:scale-95"
            >
              {t('下一首', 'Next')}
            </button>
          </div>
        </div>
      )}

      {/* Apple Music Track Header Bar (2-Row on Mobile so full Song Title never truncates!) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {performanceMode ? (
          <div className="flex items-center justify-between gap-2 w-full">
            <button
              type="button"
              onClick={exitStageMode}
              className="text-[15px] sm:text-[16px] font-medium text-[var(--accent)] active:opacity-50 shrink-0"
            >
              {t('完成', 'Done')}
            </button>
            <div className="text-center min-w-0 flex-1">
              <div className="text-[14.5px] sm:text-[16px] font-semibold text-[var(--text-primary)] truncate">
                {song.title}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] font-readout">
                {bpm} BPM · Capo {capo}
                {btLatencyMs > 0 ? ` · BT ${btLatencyMs}ms` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isLandscape && (
                <button
                  type="button"
                  onClick={() => void enterStageMode(true)}
                  aria-label={t('旋转为横屏', 'Switch to landscape')}
                  className="h-7 px-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)] text-[11.5px] font-semibold inline-flex items-center gap-1 active:opacity-60"
                >
                  <RotateCw className="w-3 h-3 text-[var(--accent)]" />
                  <span>{t('横屏', 'Rotate')}</span>
                </button>
              )}
              <span className="text-[12.5px] sm:text-[13px] font-semibold text-[var(--text-muted)] font-readout">
                {cur.bar}/{flatMeasures.length}
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="text-[19px] sm:text-[20px] font-bold tracking-tight text-[var(--text-primary)] truncate">
                  {song.title}
                </h1>
                {savedPreset && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold shrink-0">
                    {t('已存方案', 'Saved')}
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)] truncate">
                {t(`${playKey} 调`, `Key ${playKey}`)} · {bpm} BPM
                {capo > 0 ? ` · Capo ${capo}` : ''} · {song.artist}
              </p>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="toggle-band-mixer-btn"
                  onClick={() => setMixerOpen((v) => !v)}
                  aria-label={t('6轨分轨调音台', '6-Track Mixer')}
                  className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-full text-[11.5px] sm:text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 transition ${
                    mixerOpen || bandMixer.guitar.muted || splitClickChannel
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>{t('调音台', 'Mixer')}</span>
                </button>
                <button
                  type="button"
                  data-testid="open-band-sync-btn"
                  onClick={() => setBandRoomOpen(true)}
                  aria-label={t('乐队联机合奏', 'Band Sync Room')}
                  className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-full text-[11.5px] sm:text-[12px] font-bold inline-flex items-center gap-1 active:scale-95 transition ${
                    roomCode
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{roomCode ? roomCode : t('联机', 'Band')}</span>
                </button>
                <button
                  type="button"
                  data-testid="save-song-preset-btn"
                  onClick={handleSaveCurrentPreset}
                  title={t('保存本曲调性/速度/调音台方案', 'Save song preset')}
                  aria-label={t('保存方案', 'Save preset')}
                  className="h-8 sm:h-9 px-2.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-[11.5px] font-semibold inline-flex items-center gap-1 active:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('存方案', 'Save')}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  aria-label={t('导出乐谱', 'Export sheet')}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] inline-flex items-center justify-center active:opacity-60"
                >
                  <Share className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void enterStageMode(false)}
                  aria-label={t('纯净演奏模式', 'Stage Mode')}
                  className="h-8 sm:h-9 px-2.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11.5px] sm:text-[12.5px] font-semibold inline-flex items-center gap-1 active:opacity-60"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{t('全屏', 'Stage')}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Collapsible Bandeng V9 6-Track Band Mixer + L/R Split + BT Latency Calibration */}
      {mixerOpen && !performanceMode && (
        <BandMixerPanel
          mixer={bandMixer}
          onChangeMixer={(nextM) => {
            setBandMixer(nextM);
            setMetronomeOn(!nextM.click.muted);
          }}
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

      {/* Multi-Instrument Synchronized Score Tabs (Lyrics / Guitar TAB / Bass TAB / Drums / Fretboard) */}
      <IosSegmentedControl
        value={viewMode === 'classic' ? 'lyrics' : viewMode}
        onChange={(v) => setViewMode(v as PlayerViewMode)}
        options={[
          { value: 'lyrics', label: t('弹唱', 'Lyrics') },
          { value: 'tab', label: t('吉他谱', 'Guitar') },
          { value: 'bass', label: t('贝斯谱', 'Bass') },
          { value: 'drums', label: t('鼓谱', 'Drums') },
          { value: 'fretboard', label: t('指板', 'Chord') },
        ]}
      />

      {/* Quick Full-Song Section Jump & Right-Hand Groove Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {song.sections.map((sec, sIdx) => {
            const isCurrent = cur.sectionIdx === sIdx;
            const isLooped = loopSectionIdx === sIdx;
            const firstBarIdx = flatMeasures.findIndex((m) => m.sectionIdx === sIdx);
            const shortLbl = sec.nameZh.split(/[·•]/)[0].trim();
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  if (firstBarIdx >= 0) seekToMeasure(firstBarIdx, false);
                }}
                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold shrink-0 inline-flex items-center gap-1 transition-all ${
                  isLooped
                    ? 'bg-[#FF9500] text-white shadow-xs'
                    : isCurrent
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {isLooped && <Repeat className="w-3 h-3" />}
                <span>{lang === 'zh' ? shortLbl : sec.nameEn.split('·')[0].trim()}</span>
              </button>
            );
          })}
        </div>
        {viewMode !== 'lyrics' && (
          <div className="flex items-center justify-between gap-2 px-1 text-[11.5px] text-[var(--text-muted)]">
            <span className="truncate font-medium">
              {lang === 'zh' ? curSection?.nameZh : curSection?.nameEn}
            </span>
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-[10.5px]">
              {lang === 'zh' ? curStyleMeta.labelZh : curStyleMeta.labelEn} · {curStyleMeta.patternText}
            </span>
          </div>
        )}
      </div>

      {/* Subtle Transient Toast (Count-In / Pedal / Progressive) */}
      {(countInLeft > 0 || pedalToast || statusNotice) && (
        <div className="text-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[12px] font-semibold ${
              countInLeft > 0
                ? 'bg-[#FF9500] text-white'
                : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            {countInLeft > 0
              ? t(`预备拍 ${countInLeft}`, `Count-In ${countInLeft}`)
              : pedalToast || statusNotice}
          </span>
        </div>
      )}

      {/* Apple Music Focal Stage Card */}
      <section
        className={`ios-group ${viewMode === 'lyrics' && !performanceMode ? 'p-3 sm:p-4 space-y-2.5' : 'p-4 sm:p-5 space-y-4'} ${
          performanceMode ? 'flex-1 flex flex-col justify-between' : ''
        }`}
      >
        {/* Minimal iOS Beat Pulse Bar + Measure Counter */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-label="节拍指示">
            {Array.from({ length: cur.beats }).map((_, b) => {
              const active = playing && beat === b;
              const isCountIn = countInLeft > 0;
              return (
                <span
                  key={b}
                  className="h-1.5 rounded-full transition-all duration-100"
                  style={{
                    width: active ? '26px' : '16px',
                    backgroundColor: isCountIn
                      ? '#FF9500'
                      : active
                        ? b === 0
                          ? 'var(--accent)'
                          : 'var(--ios-blue)'
                        : 'var(--ios-fill)',
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--text-muted)] tabular-nums">
            {splitClickChannel && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 text-[10px] font-bold">
                L/R分轨
              </span>
            )}
            {btLatencyMs > 0 && (
              <span className="inline-flex items-center gap-0.5 text-sky-500 text-[10.5px] font-readout font-bold">
                <Bluetooth className="w-3 h-3" />
                {btLatencyMs}ms
              </span>
            )}
            {wakeLockActive && (
              <span className="inline-flex items-center gap-1 text-[#FF9500]">
                <Sun className="w-3.5 h-3.5" />
                {t('常亮', 'Awake')}
              </span>
            )}
            {micOn && (
              <span className={barMatched ? 'text-[#34C759] font-semibold' : 'text-[var(--ios-blue)]'}>
                {lastPitch ? `${lastPitch.noteName}${lastPitch.octave}` : t('听音中', 'Listening')}
              </span>
            )}
            {streak > 0 && <span className="text-[var(--accent)] font-semibold">{streak}x</span>}
            <button
              type="button"
              data-testid="edit-current-measure-note-btn"
              onClick={() => openNoteEditor(curIdx)}
              title={t('为当前小节添加批注', 'Annotate current measure')}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold transition ${
                songMeasureNotes[curIdx]
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
              }`}
            >
              <StickyNote className="w-3 h-3" />
              <span>{songMeasureNotes[curIdx] ? t('批注', 'Note') : t('加批注', '+Note')}</span>
            </button>
            <span>
              {cur.bar} / {flatMeasures.length}
            </span>
          </div>
        </div>

        {/* Active Measure Live Performance Annotation Banner */}
        {songMeasureNotes[curIdx] && (
          <div
            data-testid="active-measure-note-banner"
            onClick={() => openNoteEditor(curIdx)}
            className="px-3 py-1.5 rounded-[10px] bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-200 text-[12px] font-semibold flex items-center justify-between gap-2 cursor-pointer"
          >
            <span>📝 第 {cur.bar} 小节批注：{songMeasureNotes[curIdx]}</span>
            <span className="text-[10.5px] opacity-70 shrink-0">{t('点此编辑', 'Edit')}</span>
          </div>
        )}

        {/* Central Stage Content */}
        <div className="flex flex-col items-center justify-center py-2">
          {viewMode === 'lyrics' ? (
            <div className="w-full">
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
          ) : viewMode === 'classic' ? (
            <div className="text-center space-y-2.5 py-3 w-full">
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setChartNotationMode(
                      chartNotationMode === 'degree'
                        ? 'chord'
                        : chartNotationMode === 'chord'
                          ? 'dual'
                          : 'degree'
                    )
                  }
                  className="px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-bold"
                >
                  {chartNotationMode === 'degree'
                    ? t('当前：级数谱（点切和弦）', 'Mode: Degrees')
                    : chartNotationMode === 'chord'
                      ? t('当前：和弦谱（点切双显）', 'Mode: Chords')
                      : t('当前：双显（点切级数）', 'Mode: Dual')}
                </button>
              </div>
              <div
                className={`font-black tracking-tight font-readout leading-none ${
                  performanceMode ? 'text-[76px]' : 'text-[64px]'
                } ${chartNotationMode === 'degree' ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}`}
              >
                {chartNotationMode === 'degree' ? curDegree : curLiveChord}
              </div>
              <div className="flex items-center justify-center gap-2 text-[14px]">
                <span className="px-2.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] font-bold font-readout">
                  {chartNotationMode === 'degree' ? curLiveChord : `${t('级数', 'Deg')} ${curDegree}`}
                </span>
                <span className="font-mono text-[var(--text-secondary)] font-medium">{cur.jianpu}</span>
              </div>
              {curLyricLine && (
                <div className="max-w-md mx-auto pt-1 space-y-0.5">
                  <div className="text-[17px] font-bold text-[var(--text-primary)] leading-snug">
                    {curLyricLine}
                  </div>
                  {nextLyricLine && (
                    <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                      {t('下句：', 'Next: ')}
                      {nextLyricLine}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : viewMode === 'bass' || viewMode === 'drums' ? (
            <div className="w-full">
              <BandInstrumentScoreView
                mode={viewMode}
                measures={flatMeasures.map((fm) => ({
                  bar: fm.bar,
                  chord: transposeChordForKey(fm.chord, keyShift, playKey),
                  sectionIdx: fm.sectionIdx,
                  sectionName: fm.sectionName,
                }))}
                activeMeasureIdx={curIdx}
                activeBeat={beat}
                beatsPerBar={cur.beats || 4}
                style={backingStyle}
                playing={playing}
                measureNotes={songMeasureNotes}
                onSelectMeasure={(idx) => seekToMeasure(idx, true)}
                onEditNote={openNoteEditor}
                t={t}
              />
            </div>
          ) : viewMode === 'tab' ? (
            <div className="w-full space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-[28px] font-extrabold tracking-tight text-[var(--text-primary)] leading-none font-readout">
                    {chartNotationMode === 'degree' ? curDegree : curLiveChord}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[12px] font-bold font-readout">
                    {chartNotationMode === 'degree' ? curLiveChord : curDegree}
                  </span>
                  <span className="text-[12px] font-mono text-[var(--text-muted)] truncate">
                    m.{cur.bar} · {cur.jianpu}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setChartNotationMode(chartNotationMode === 'degree' ? 'chord' : 'degree')
                  }
                  className="px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[11px] font-bold text-[var(--accent)] shrink-0"
                >
                  {chartNotationMode === 'degree' ? t('切和弦', 'Chords') : t('切级数', 'Degrees')}
                </button>
              </div>
              {curLyricLine && (
                <div className="px-3 py-1.5 rounded-[10px] bg-[var(--bg-soft)] flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-bold text-[var(--text-primary)] truncate">{curLyricLine}</span>
                  {nextLyricLine && (
                    <span className="text-[11px] text-[var(--text-muted)] truncate shrink-0 max-w-[40%]">
                      → {nextLyricLine}
                    </span>
                  )}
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
            <div className="flex flex-col items-center">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-[34px] font-bold tracking-tight text-[var(--text-primary)] font-readout">
                  {chartNotationMode === 'degree' ? curDegree : curLiveChord}
                </span>
                <span className="text-[13px] font-bold text-[var(--accent)] font-readout">
                  {chartNotationMode === 'degree' ? curLiveChord : curDegree}
                </span>
                <span className="text-[13px] font-mono text-[var(--text-muted)]">{cur.jianpu}</span>
              </div>
              {curLyricLine && (
                <div className="text-[13.5px] font-semibold text-[var(--text-secondary)] mb-1.5 text-center max-w-xs truncate">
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
        </div>

        {/* Clean Hairline Divider + Compact NEXT Preview Row (hidden in compact phone landscape stage & in lyrics sheet where upcoming bars are already shown) */}
        {!(performanceMode && isCompactLandscape) && viewMode !== 'lyrics' && (
          <div className="pt-3 border-t border-[var(--ios-separator)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                {t('下一个和弦 / 级数', 'UP NEXT')}
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-[22px] font-bold text-[var(--text-primary)] font-readout">
                  {chartNotationMode === 'degree' ? nextDegree : nextLiveChord}
                </span>
                <span className="text-[12px] font-semibold text-[var(--accent)] font-readout">
                  {chartNotationMode === 'degree' ? nextLiveChord : nextDegree}
                </span>
                <span className="text-[12px] text-[var(--text-secondary)]">
                  第 {next.bar} 小节
                </span>
              </div>
            </div>
            <div className="shrink-0 scale-90 origin-right">
              <ChordDiagram
                frets={nextChordObj.frets}
                fingers={nextChordObj.fingers}
                barre={nextChordObj.barre}
                capo={capo}
                size="sm"
              />
            </div>
          </div>
        )}

        {/* Stage Mode 4-Bar Stand Strip */}
        {performanceMode && !isCompactLandscape && (
          <div className="grid grid-cols-4 gap-2 pt-1">
            {upcomingBars.map((m, i) => (
              <div
                key={`${m.bar}-${i}`}
                className={`p-2.5 rounded-[12px] text-center min-w-0 transition-colors ${
                  i === 0
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                }`}
              >
                <div className="text-[10px] font-medium opacity-75 truncate">
                  m.{m.bar} · {m.roman}
                </div>
                <div className="text-[16px] font-bold mt-0.5 truncate">{m.chord}</div>
              </div>
            ))}
          </div>
        )}

        {/* Progressive Speed-Up Indicator when active */}
        {progressiveOn && (
          <div className="pt-3 border-t border-[var(--ios-separator)] flex items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-[var(--text-secondary)]">
              {t(`越练越快 · 第 ${progLoopsDone} 遍`, `Progressive · Loop ${progLoopsDone}`)}
            </span>
            <div className="flex gap-1">
              {[70, 80, 90, 100].map((p) => (
                <span
                  key={p}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                    progPct >= p
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
                  }`}
                >
                  {p}%
                </span>
              ))}
            </div>
          </div>
        )}

        {micError && (
          <div className="text-center space-y-1.5">
            <div className="text-[12px] font-medium text-[#FF3B30]">{micError}</div>
            {hasNativeIosMic() && (
              <button
                type="button"
                onClick={() => openNativeIosSettings()}
                className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-600 text-[11.5px] font-bold"
              >
                {t('前往 iOS 系统设置开启麦克风', 'Open iOS Settings')}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Transport Deck + Tablet 2-Column Studio Workspace */}
      <div className={!performanceMode ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start' : ''}>
        <div className={!performanceMode ? 'lg:col-span-5 space-y-3' : ''}>
          {/* Apple Music Transport Deck */}
          <section className={`ios-group ${performanceMode && isCompactLandscape ? 'p-2.5 space-y-2' : 'p-4 space-y-4'}`}>
            {/* Scrubbable Measure Timeline */}
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={Math.max(0, flatMeasures.length - 1)}
                value={curIdx}
                onChange={(e) => {
                  seekToMeasure(Number(e.target.value), false);
                }}
                aria-label={t('小节进度', 'Measure progress')}
                className="w-full h-1.5 accent-[#FA2D48] cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                <span>第 {cur.bar} 小节</span>
                <span>{lang === 'zh' ? song.patternNameZh : song.patternNameEn}</span>
                <span>共 {flatMeasures.length} 小节</span>
              </div>
            </div>

            {/* Centered Apple Music Playback Controls */}
            <div className={`flex items-center justify-center ${performanceMode && isCompactLandscape ? 'gap-4' : 'gap-6'}`}>
              <button
                type="button"
                onClick={() => {
                  stopTimers();
                  setPlaying(false);
                  seekToMeasure(0, false);
                  setStreak(0);
                }}
                aria-label={t('从头开始', 'Reset')}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full text-[var(--text-secondary)] inline-flex items-center justify-center active:bg-[var(--ios-fill)]"
              >
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              <button
                type="button"
                onClick={() => stepMeasure(-1)}
                aria-label={t('上一小节', 'Previous bar')}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[var(--text-primary)] inline-flex items-center justify-center active:bg-[var(--ios-fill)]"
              >
                <SkipBack className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={toggleStartStop}
                aria-label={playing || countInLeft > 0 ? t('暂停', 'Pause') : t('播放', 'Play')}
                className={`${
                  performanceMode && isCompactLandscape ? 'w-11 h-11' : 'w-14 h-14'
                } rounded-full bg-[var(--accent)] text-white inline-flex items-center justify-center shadow-md active:scale-95 transition-transform`}
              >
                {playing || countInLeft > 0 ? (
                  <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                ) : (
                  <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => stepMeasure(1)}
                aria-label={t('下一小节', 'Next bar')}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full text-[var(--text-primary)] inline-flex items-center justify-center active:bg-[var(--ios-fill)]"
              >
                <SkipForward className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => (performanceMode ? exitStageMode() : void enterStageMode(false))}
                aria-label={t('切换全屏演奏', 'Toggle Stage Mode')}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center active:bg-[var(--ios-fill)] ${
                  performanceMode ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Maximize2 className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>

            {/* 1-Tap Beginner Slow-Down Presets (Clean Monospace, Zero Emoji) */}
            {!(performanceMode && isCompactLandscape) && (
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { pct: 0.7, label: t('慢练 0.7×', 'Slow 0.7×') },
                  { pct: 0.85, label: t('偏慢 0.85×', 'Steady 0.85×') },
                  { pct: 1, label: t('原速 1.0×', 'Original 1.0×') },
                ].map((sp) => {
                  const targetBpm = Math.max(40, Math.round(song.bpm * sp.pct));
                  const active = Math.abs(bpm - targetBpm) <= 2;
                  return (
                    <button
                      key={sp.pct}
                      type="button"
                      onClick={() => setBpm(targetBpm)}
                      className={`h-8 rounded-[9px] text-[12px] font-semibold font-readout transition-colors ${
                        active
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--bg-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Smart Beginner C/G Capo Preset Chip (Bandeng V9 Style) */}
            {!(performanceMode && isCompactLandscape) && (
              <button
                type="button"
                data-testid="smart-capo-btn"
                onClick={() => {
                  setPlayKey(smartBeginnerCapo.playKey);
                  setCapo(smartBeginnerCapo.capo);
                  flashPedalToast(
                    t(
                      `已套用 ${smartBeginnerCapo.playKey} 调指法 + 变调夹 ${smartBeginnerCapo.capo} 品`,
                      `Applied ${smartBeginnerCapo.playKey} shapes + Capo ${smartBeginnerCapo.capo}`
                    )
                  );
                }}
                className="w-full h-8 px-3 rounded-[9px] bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11.5px] font-semibold flex items-center justify-between gap-2 active:scale-[0.99] transition"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t(
                      `新手推荐：${smartBeginnerCapo.playKey} 调指法 · 变调夹 ${smartBeginnerCapo.capo} 品`,
                      `Easy Capo: ${smartBeginnerCapo.playKey} shapes · Capo ${smartBeginnerCapo.capo}`
                    )}
                  </span>
                </span>
                <span className="text-[10.5px] font-bold shrink-0">{t('一键套用', 'Apply')}</span>
              </button>
            )}

            {/* Native iOS Stepper Row: Speed & Capo */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--ios-separator)]">
              <div className="flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-[10px] bg-[var(--bg-soft)]">
                <button
                  type="button"
                  onClick={() => setBpm((b) => Math.max(40, b - 4))}
                  className="w-7 h-7 rounded-[7px] bg-[var(--bg-card)] text-[var(--text-primary)] inline-flex items-center justify-center shadow-xs active:opacity-60"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="text-center">
                  <div className="text-[14px] font-semibold tabular-nums text-[var(--text-primary)]">{bpm}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{t('速度', 'BPM')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setBpm((b) => Math.min(180, b + 4))}
                  className="w-7 h-7 rounded-[7px] bg-[var(--bg-card)] text-[var(--text-primary)] inline-flex items-center justify-center shadow-xs active:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-[10px] bg-[var(--bg-soft)]">
                <button
                  type="button"
                  onClick={() => setCapo((c) => Math.max(0, c - 1))}
                  className="w-7 h-7 rounded-[7px] bg-[var(--bg-card)] text-[var(--text-primary)] inline-flex items-center justify-center shadow-xs active:opacity-60"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="text-center">
                  <div className="text-[14px] font-semibold tabular-nums text-[var(--accent)]">
                    {capo === 0 ? t('不夹', '0') : t(`夹 ${capo} 品`, `Fret ${capo}`)}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{t('变调夹', 'Capo')}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setCapo((c) => Math.min(7, c + 1))}
                  className="w-7 h-7 rounded-[7px] bg-[var(--bg-card)] text-[var(--text-primary)] inline-flex items-center justify-center shadow-xs active:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {!performanceMode && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGuideAudioOn((v) => !v)}
                  className={`ios-group px-3.5 py-2.5 flex items-center justify-between text-[13px] font-semibold ${
                    guideAudioOn ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4" /> {t('原声示范', 'Guide Audio')}
                  </span>
                  <span className="text-[11px]">{guideAudioOn ? '开' : '关'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMetronomeOn((v) => !v)}
                  className={`ios-group px-3.5 py-2.5 flex items-center justify-between text-[13px] font-semibold ${
                    metronomeOn ? 'text-[#FF9500]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="w-4 h-4" /> {t('节拍滴答', 'Click')}
                  </span>
                  <span className="text-[11px]">{metronomeOn ? '开' : '关'}</span>
                </button>
              </div>

              <section className="ios-group overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMoreControlsOpen((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-[13.5px] font-semibold text-[var(--text-secondary)] active:bg-[var(--ios-fill)]"
                >
                  <span>{t('更多跟弹设置（预备拍 / 越练越快 / 麦克风）', 'More Practice Options')}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${moreControlsOpen ? 'rotate-180' : ''}`} />
                </button>

                {moreControlsOpen && (
                  <div className="border-t border-[var(--ios-separator)]">
                    <IosListRow
                      icon={
                        <IosSquircleIcon bg="#007AFF">
                          <Timer className="w-4 h-4" />
                        </IosSquircleIcon>
                      }
                      title={t('1·2·3·4 预备拍', 'Count-In Bar')}
                      right={<IosSwitch checked={countInEnabled} onChange={setCountInEnabled} ariaLabel="预备拍" />}
                    />
                    <IosListRow
                      icon={
                        <IosSquircleIcon bg="#FA2D48">
                          <TrendingUp className="w-4 h-4" />
                        </IosSquircleIcon>
                      }
                      title={t('越练越快 (70%→100%)', 'Auto Speed-Up')}
                      subtitle={t('每弹完 2 遍自动提速 10%', '+10% tempo every 2 loops')}
                      right={<IosSwitch checked={progressiveOn} onChange={setProgressive} ariaLabel="越练越快" />}
                    />
                    <IosListRow
                      icon={
                        <IosSquircleIcon bg="#34C759">
                          <Mic className="w-4 h-4" />
                        </IosSquircleIcon>
                      }
                      title={t('麦克风跟弹听音', 'Mic Pitch Follow')}
                      subtitle={t('自动听音判断是否弹准', 'Match played chords live')}
                      right={
                        <IosSwitch
                          checked={micOn}
                          onChange={(v) => {
                            setAdaptive(v);
                            void toggleMic(v);
                          }}
                          ariaLabel="麦克风收音"
                        />
                      }
                    />
                    <IosListRow
                      icon={
                        <IosSquircleIcon bg="#30B0C7">
                          <Gauge className="w-4 h-4" />
                        </IosSquircleIcon>
                      }
                      title={t('先去调音', 'Open Tuner')}
                      onClick={() => navigate('/tools/tuner')}
                      chevron
                    />
                    {/* Bluetooth Foot Pedal Custom Action Mapping (Bandeng V9 Style) */}
                    <div className="px-4 py-3 space-y-2 border-t border-[var(--ios-separator)] bg-[var(--bg-soft)]/50">
                      <div className="text-[12px] font-bold text-[var(--text-primary)] flex items-center justify-between">
                        <span>{t('蓝牙踏板键位自定义', 'Bluetooth Pedal Key Mapping')}</span>
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          {t('支持翻页/切歌/音量', 'Page / Song / Vol')}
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
                          <label
                            key={slot.keyName}
                            className="flex flex-col gap-0.5 text-[10.5px] text-[var(--text-muted)]"
                          >
                            <span className="font-semibold">{slot.label}</span>
                            <select
                              value={pedalMap[slot.keyName]}
                              onChange={(e) =>
                                setPedalMapping({
                                  ...pedalMap,
                                  [slot.keyName]: e.target.value as PedalAction,
                                })
                              }
                              className="h-7 px-2 rounded-[8px] bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)]"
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
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Normal Mode Right Column on Tablets: Progression Stream + Practice Tip */}
        {!performanceMode && (
          <div className="lg:col-span-7 space-y-4">
            {/* Native iOS Inset Grouped Progression Stream */}
            <div>
              <div className="ios-section-header flex items-center justify-between">
                <span>{t('和声进行 · 点段落可单段循环', 'PROGRESSION · TAP SECTION TO LOOP')}</span>
                {loopSectionIdx !== null && (
                  <button
                    type="button"
                    onClick={() => setLoopSectionIdx(null)}
                    className="text-[var(--accent)] font-semibold"
                  >
                    {t('取消循环', 'Clear')}
                  </button>
                )}
              </div>
              <section className="ios-group p-4 space-y-3.5">
                {song.sections.map((sec, sIdx) => {
                  const isLooped = loopSectionIdx === sIdx;
                  return (
                    <div key={sec.id} className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setLoopSectionIdx((prev) => (prev === sIdx ? null : sIdx))}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold transition-colors ${
                          isLooped
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <Repeat className="w-3 h-3" />
                        {lang === 'zh' ? sec.nameZh : sec.nameEn}
                      </button>
                      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-6 gap-1.5">
                        {sec.measures.map((m) => {
                          const globalIdx = flatMeasures.findIndex((fm) => fm.bar === m.bar);
                          const isActive = globalIdx === curIdx;
                          const degStr = chordToArabicDegree(m.chord, song.key).degree;
                          const liveCh = transposeChordForKey(m.chord, keyShift, playKey);
                          const barNote = songMeasureNotes[globalIdx];
                          return (
                            <button
                              key={m.bar}
                              type="button"
                              onClick={() => {
                                seekToMeasure(globalIdx, true);
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                openNoteEditor(globalIdx);
                              }}
                              className={`relative py-2 px-1.5 rounded-[10px] text-center transition-all ${
                                isActive
                                  ? 'bg-[var(--accent)] text-white shadow-xs'
                                  : 'bg-[var(--bg-soft)] text-[var(--text-primary)] active:opacity-70'
                              }`}
                            >
                              {barNote && (
                                <span
                                  title={barNote}
                                  className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-400"
                                />
                              )}
                              <div className="text-[14px] font-bold font-readout leading-tight truncate">
                                {chartNotationMode === 'degree' ? degStr : liveCh}
                              </div>
                              <div className="text-[10px] opacity-65 mt-0.5 font-readout truncate">
                                {barNote ? `📝${barNote}` : chartNotationMode === 'degree' ? liveCh : degStr}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>

            {/* Clean Finger Tip Card */}
            <div>
              <div className="ios-section-header">{t('练琴小贴士', 'PRACTICE TIP')}</div>
              <button
                type="button"
                onClick={() => setTipIdx((i) => (tips.length > 0 ? (i + 1) % tips.length : 0))}
                className="w-full ios-group p-3.5 text-left flex items-start gap-3 active:bg-[var(--ios-fill)] transition-colors"
              >
                <IosSquircleIcon bg="#27272A" size="sm">
                  <Bookmark className="w-3.5 h-3.5" />
                </IosSquircleIcon>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    {t(`指法要点（点我换一条 ${tipIdx + 1}/${tips.length}）`, `Tip (${tipIdx + 1}/${tips.length})`)}
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                    {tips[tipIdx]}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--ios-chevron)] shrink-0 mt-1" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ScoreExportModal
        song={song}
        capo={capo}
        open={exportOpen}
        onClose={() => setExportOpen(false)}
      />

      {/* Measure Performance Annotation Editor Modal */}
      {editingNoteIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setEditingNoteIdx(null)}
        >
          <div
            data-testid="measure-note-modal"
            className="w-full max-w-sm rounded-[20px] bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="text-[14.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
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
                  className="px-2 py-0.5 rounded-full bg-[var(--bg-soft)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)]"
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

      {/* Band Multi-Device Live Sync Room Modal */}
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
