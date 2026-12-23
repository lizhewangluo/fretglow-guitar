import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  Upload,
  Mic,
  Square,
  RotateCcw,
  Sparkles,
  Volume2,
  Repeat,
  Save,
  Copy,
  Download,
  Sliders,
  Music2,
  Plus,
  Trash2,
  Check,
  Wand2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, OPEN_STRING_MIDI } from '../../audio/guitarSynth';
import {
  MicPitchListener,
  hasNativeIosMic,
  openNativeIosSettings,
  startNativeIosRecording,
  stopNativeIosRecording,
  type PitchReading,
} from '../../audio/pitchDetector';
import { findChordByName } from '../../data/chords';
import { CHROMATIC_SHARP } from '../../data/musicTheory';
import type { TabNoteEvent } from '../../data/curriculumTypes';
import { ScrollingTabJianpu } from '../../components/ScrollingTabJianpu';
import { IosSegmentedControl } from '../../components/IosPrimitives';
import {
  analyzeGuitarAudioBuffer,
  decodeAudioFileToBuffer,
  encodeAudioBufferToWavBlob,
  exportChordsToChordPro,
  exportTabToAscii,
  synthesizeDemoGuitarBuffer,
  type FretPositionPref,
  type TranscribeBar,
  type TranscribeDemoId,
  type TranscriptionResult,
} from '../../audio/audioTranscriber';

type EqPreset = 'full' | 'guitar' | 'bass' | 'vocal-cut';
type EditorView = 'chords' | 'tab';

const SPEED_OPTIONS = [0.5, 0.65, 0.75, 0.85, 1.0] as const;
const QUICK_CHORD_SUFFIXES = ['', 'm', '7', 'maj7', 'm7', 'sus4', '5'] as const;

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const TranscribePage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t, voice, addCustomSong } = useApp();

  // Audio source & analysis state
  const [songTitle, setSongTitle] = useState('');
  const [songArtist, setSongArtist] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const decodedBufferRef = useRef<AudioBuffer | null>(null);
  const [result, setResult] = useState<TranscriptionResult | null>(null);

  // Editable copies of bars & TAB events so user can refine every chord & note!
  const [bars, setBars] = useState<TranscribeBar[]>([]);
  const [tabEvents, setTabEvents] = useState<TabNoteEvent[]>([]);
  const [bpm, setBpm] = useState(92);
  const [timeSig, setTimeSig] = useState<'4/4' | '3/4'>('4/4');
  const [songKey, setSongKey] = useState('C');
  const [capo, setCapo] = useState(0);
  const [posPref, setPosPref] = useState<FretPositionPref>('open');
  const [editorView, setEditorView] = useState<EditorView>('chords');

  // Interactive selection for editing
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(0);
  const [selectedEventIdx, setSelectedEventIdx] = useState<number>(0);

  // Pro audio playback state (original audio with pitch-preserving slowdown + WebAudio EQ)
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const eqCtxRef = useRef<AudioContext | null>(null);
  const eqNodesRef = useRef<{
    fullGain: GainNode;
    guitarGain: GainNode;
    bassGain: GainNode;
    vocalCutGain: GainNode;
  } | null>(null);

  const [playingAudio, setPlayingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [eqPreset, setEqPreset] = useState<EqPreset>('full');
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Synth playback state ("试听扒出的谱")
  const [playingSynth, setPlayingSynth] = useState(false);
  const [synthPlayEpoch, setSynthPlayEpoch] = useState(0);
  const synthTimerRef = useRef<number | null>(null);

  // Mic live recording + real-time pitch display
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [livePitch, setLivePitch] = useState<PitchReading | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recTickRef = useRef<number | null>(null);
  const micListenerRef = useRef<MicPitchListener | null>(null);

  // Tap BPM buffer
  const tapTimesRef = useRef<number[]>([]);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  // Waveform canvas ref
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Clean up object URLs, timers & Web Audio on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (synthTimerRef.current !== null) window.clearTimeout(synthTimerRef.current);
      if (recTickRef.current !== null) window.clearInterval(recTickRef.current);
      micListenerRef.current?.stop();
      recStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (eqCtxRef.current) void eqCtxRef.current.close().catch(() => {});
    };
  }, [audioUrl]);

  // Set up Web Audio EQ + Stereo Side Vocal-Cancel graph once `<audio>` element is mounted
  const ensureEqGraph = useCallback(() => {
    const el = audioElRef.current;
    if (!el || eqNodesRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const src = ctx.createMediaElementSource(el);
      const master = ctx.createGain();
      master.gain.value = 1.0;
      master.connect(ctx.destination);

      // Branch 1: Full original audio
      const fullGain = ctx.createGain();
      fullGain.gain.value = 1;
      src.connect(fullGain);
      fullGain.connect(master);

      // Branch 2: Guitar Midrange Focus (HPF 165Hz + Mid Boost 1.45kHz + LPF 4.6kHz)
      const gHpf = ctx.createBiquadFilter();
      gHpf.type = 'highpass';
      gHpf.frequency.value = 165;
      const gPeak = ctx.createBiquadFilter();
      gPeak.type = 'peaking';
      gPeak.frequency.value = 1450;
      gPeak.Q.value = 0.9;
      gPeak.gain.value = 6.5;
      const gLpf = ctx.createBiquadFilter();
      gLpf.type = 'lowpass';
      gLpf.frequency.value = 4600;
      const guitarGain = ctx.createGain();
      guitarGain.gain.value = 0;
      src.connect(gHpf);
      gHpf.connect(gPeak);
      gPeak.connect(gLpf);
      gLpf.connect(guitarGain);
      guitarGain.connect(master);

      // Branch 3: Bass Root Isolation (LPF 240Hz + 105Hz Root Boost — guitarist's #1 ear-training trick!)
      const bLpf = ctx.createBiquadFilter();
      bLpf.type = 'lowpass';
      bLpf.frequency.value = 240;
      bLpf.Q.value = 1.1;
      const bBoost = ctx.createBiquadFilter();
      bBoost.type = 'peaking';
      bBoost.frequency.value = 105;
      bBoost.Q.value = 1.2;
      bBoost.gain.value = 8.0;
      const bassGain = ctx.createGain();
      bassGain.gain.value = 0;
      src.connect(bLpf);
      bLpf.connect(bBoost);
      bBoost.connect(bassGain);
      bassGain.connect(master);

      // Branch 4: Stereo Center Vocal-Cancel (L - R side signal + gentle warm low-end keep)
      const splitter = ctx.createChannelSplitter(2);
      const invertR = ctx.createGain();
      invertR.gain.value = -1;
      const sideSum = ctx.createGain();
      sideSum.gain.value = 0.95;
      const vocalCutGain = ctx.createGain();
      vocalCutGain.gain.value = 0;
      src.connect(splitter);
      splitter.connect(sideSum, 0);
      splitter.connect(invertR, 1);
      invertR.connect(sideSum);
      sideSum.connect(vocalCutGain);
      vocalCutGain.connect(master);

      eqCtxRef.current = ctx;
      eqNodesRef.current = { fullGain, guitarGain, bassGain, vocalCutGain };
    } catch {
      /* Fallback to direct <audio> playback if MediaElementSource is unavailable */
    }
  }, []);

  // Switch active EQ branch smoothly
  useEffect(() => {
    const nodes = eqNodesRef.current;
    const ctx = eqCtxRef.current;
    if (!nodes || !ctx) return;
    const now = ctx.currentTime;
    nodes.fullGain.gain.setTargetAtTime(eqPreset === 'full' ? 1 : 0, now, 0.02);
    nodes.guitarGain.gain.setTargetAtTime(eqPreset === 'guitar' ? 1.18 : 0, now, 0.02);
    nodes.bassGain.gain.setTargetAtTime(eqPreset === 'bass' ? 1.35 : 0, now, 0.02);
    nodes.vocalCutGain.gain.setTargetAtTime(eqPreset === 'vocal-cut' ? 1.25 : 0, now, 0.02);
  }, [eqPreset]);

  // Sync pitch-preserving playback rate onto `<audio>`
  useEffect(() => {
    const el = audioElRef.current;
    if (!el) return;
    const elAny = el as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    elAny.preservesPitch = true;
    elAny.webkitPreservesPitch = true;
    elAny.mozPreservesPitch = true;
    el.playbackRate = playbackRate;
  }, [playbackRate, audioUrl]);

  // Apply fresh DSP analysis result to state
  const applyAnalysisResult = useCallback(
    (res: TranscriptionResult, sourceLabel: string) => {
      setResult(res);
      setBars(res.bars);
      setTabEvents(res.tabEvents);
      setBpm(res.bpm);
      setTimeSig(res.timeSig);
      setSongKey(res.estimatedKey);
      setCapo(res.suggestedCapo);
      setSelectedBarIdx(0);
      setSelectedEventIdx(0);
      setLoopA(null);
      setLoopB(null);
      setCurrentTime(0);
      setStatusMsg(
        t(
          `${sourceLabel} · 识别 ${res.bars.length} 小节和弦 / ${res.tabEvents.length} 个旋律音符 · ${res.bpm} BPM · ${res.estimatedKey} 调`,
          `${sourceLabel} · ${res.bars.length} bars / ${res.tabEvents.length} notes · ${res.bpm} BPM · Key ${res.estimatedKey}`
        )
      );
    },
    [t]
  );

  const stopSynthPlayback = useCallback(() => {
    if (synthTimerRef.current !== null) {
      window.clearTimeout(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    setPlayingSynth(false);
  }, []);

  const stopAudioPlayback = useCallback(() => {
    const el = audioElRef.current;
    if (el && !el.paused) el.pause();
    setPlayingAudio(false);
  }, []);

  // Load & transcribe an AudioBuffer (from file, mic, or demo)
  const loadAndTranscribeBuffer = useCallback(
    (
      buf: AudioBuffer,
      meta: { titleZh: string; titleEn: string; artist: string; hintBpm?: number; sourceLabel: string; preferTab?: boolean }
    ) => {
      stopAudioPlayback();
      stopSynthPlayback();
      setAnalyzing(true);
      setErrorMsg(null);
      decodedBufferRef.current = buf;

      // Wrap in 16-bit WAV Blob URL so `<audio>` supports true pitch-preserving slowdown & seeking!
      const wavBlob = encodeAudioBufferToWavBlob(buf);
      const nextUrl = URL.createObjectURL(wavBlob);
      setAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setSongTitle(lang === 'zh' ? meta.titleZh : meta.titleEn);
      setSongArtist(meta.artist);

      // Run analysis on next frame so spinner paints cleanly
      window.setTimeout(() => {
        try {
          const res = analyzeGuitarAudioBuffer(buf, {
            overrideBpm: meta.hintBpm,
            timeSig,
            positionPref: posPref,
          });
          applyAnalysisResult(res, meta.sourceLabel);
          if (meta.preferTab && res.tabEvents.length > 0) {
            setEditorView('tab');
          } else {
            setEditorView('chords');
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : t('音频分析失败', 'Analysis failed'));
        } finally {
          setAnalyzing(false);
        }
      }, 30);
    },
    [applyAnalysisResult, lang, posPref, stopAudioPlayback, stopSynthPlayback, t, timeSig]
  );

  // Re-run alignment when user adjusts BPM / TimeSig / Fret Position
  const handleReAnalyze = () => {
    const buf = decodedBufferRef.current;
    if (!buf) return;
    stopSynthPlayback();
    setAnalyzing(true);
    window.setTimeout(() => {
      try {
        const res = analyzeGuitarAudioBuffer(buf, {
          overrideBpm: bpm,
          timeSig,
          positionPref: posPref,
        });
        applyAnalysisResult(res, t('重新对齐完成', 'Re-aligned'));
      } finally {
        setAnalyzing(false);
      }
    }, 20);
  };

  // 1) Import local MP3 / WAV / M4A / MP4 / iPhone MOV file
  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setAnalyzing(true);
    setErrorMsg(null);
    const isVideo = /\.(mov|mp4|m4v|3gp)$/i.test(file.name) || file.type.startsWith('video/');
    setStatusMsg(
      isVideo
        ? t(`正在从视频提取音轨 ${file.name}…`, `Extracting audio track from ${file.name}…`)
        : t(`正在解码 ${file.name}…`, `Decoding ${file.name}…`)
    );
    try {
      const buf = await decodeAudioFileToBuffer(file);
      const baseName = file.name.replace(/\.[^.]+$/, '');
      loadAndTranscribeBuffer(buf, {
        titleZh: baseName,
        titleEn: baseName,
        artist: isVideo ? t('视频提音扒谱', 'Video Audio') : t('本地音频扒谱', 'Audio Upload'),
        sourceLabel: isVideo ? t('视频音轨提取并扒谱完成', 'Video Audio Transcribed') : t('本地音频解析完成', 'Decoded Audio'),
      });
    } catch (err) {
      setAnalyzing(false);
      setStatusMsg(null);
      setErrorMsg(
        err instanceof Error
          ? `${t('无法解码该音视频格式：', 'Could not decode media: ')}${err.message}`
          : t('音视频文件解码失败，请确认文件含有效音轨或尝试 MP3 / M4A / MP4 / MOV', 'Failed to decode media — check audio track or try MP3/M4A/MP4/MOV')
      );
    }
  };

  // 2) Built-in 1-tap Demo Audio Transcription
  const handleRunDemo = (preset: TranscribeDemoId) => {
    guitarSynth.unlock();
    const demo = synthesizeDemoGuitarBuffer(preset);
    loadAndTranscribeBuffer(demo.buffer, {
      titleZh: demo.titleZh,
      titleEn: demo.titleEn,
      artist: demo.artist,
      hintBpm: demo.hintBpm,
      sourceLabel: t('内置实录音频扒谱完成', 'Demo Audio Transcribed'),
      preferTab: preset === 'pentatonic-solo',
    });
  };

  // 3) Live Mic Record & Transcribe (supports BOTH Web MediaRecorder AND Native iOS IPA AVAudioRecorder!)
  const handleToggleRecord = async () => {
    if (recording) {
      if (recTickRef.current !== null) {
        window.clearInterval(recTickRef.current);
        recTickRef.current = null;
      }
      setRecording(false);
      setLivePitch(null);
      if (hasNativeIosMic()) {
        setAnalyzing(true);
        setStatusMsg(t('正在分析录音音高与和弦…', 'Transcribing recording…'));
        try {
          const blob = await stopNativeIosRecording();
          const buf = await decodeAudioFileToBuffer(blob);
          loadAndTranscribeBuffer(buf, {
            titleZh: t('我的录音扒谱', 'My Mic Recording'),
            titleEn: 'My Mic Recording',
            artist: t('麦克风实录', 'Live Mic'),
            sourceLabel: t('录音自动扒谱完成', 'Mic Recording Transcribed'),
            preferTab: true,
          });
        } catch (err) {
          setAnalyzing(false);
          setStatusMsg(null);
          setErrorMsg(
            err instanceof Error ? err.message : t('录音解码失败，请重试或录制 3 秒以上清晰吉他声', 'Could not decode mic recording')
          );
        }
        return;
      }
      recorderRef.current?.stop();
      micListenerRef.current?.stop();
      return;
    }

    stopAudioPlayback();
    stopSynthPlayback();
    setErrorMsg(null);
    try {
      if (hasNativeIosMic()) {
        await startNativeIosRecording();
        setRecording(true);
        setRecordSec(0);
        recTickRef.current = window.setInterval(() => {
          setRecordSec((s) => s + 1);
        }, 1000);
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error(t('当前浏览器不支持麦克风录音（iPhone 请使用 Safari 打开或更新至新版 IPA）', 'Microphone recording unavailable'));
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      recStreamRef.current = stream;
      recChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        recStreamRef.current = null;
        const blob = new Blob(recChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size < 400) return;
        setAnalyzing(true);
        setStatusMsg(t('正在分析录音音高与和弦…', 'Transcribing recording…'));
        try {
          const buf = await decodeAudioFileToBuffer(blob);
          loadAndTranscribeBuffer(buf, {
            titleZh: t('我的录音扒谱', 'My Mic Recording'),
            titleEn: 'My Mic Recording',
            artist: t('麦克风实录', 'Live Mic'),
            sourceLabel: t('录音自动扒谱完成', 'Mic Recording Transcribed'),
            preferTab: true,
          });
        } catch {
          setAnalyzing(false);
          setErrorMsg(t('录音解码失败，请重试或录制 3 秒以上清晰吉他声', 'Could not decode mic recording'));
        }
      };

      mr.start(250);
      setRecording(true);
      setRecordSec(0);
      recTickRef.current = window.setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);

      // Simultaneous live YIN pitch readout while recording
      const listener = new MicPitchListener();
      micListenerRef.current = listener;
      void listener.start((reading) => setLivePitch(reading)).catch(() => {});
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('无法打开麦克风权限', 'Microphone denied'));
    }
  };

  // Audio playback RAF sync (A-B loop + active bar & TAB highlight + waveform playhead)
  useEffect(() => {
    if (!playingAudio) return;
    let rafId = 0;
    const tick = () => {
      const el = audioElRef.current;
      if (el) {
        let cur = el.currentTime;
        if (loopA !== null && loopB !== null && loopB > loopA + 0.15 && cur >= loopB) {
          el.currentTime = loopA;
          cur = loopA;
        }
        setCurrentTime(cur);

        // Sync active bar
        const bIdx = bars.findIndex((b) => cur >= b.startSec && cur < b.endSec);
        if (bIdx >= 0) setSelectedBarIdx(bIdx);

        // Sync active melody TAB event
        if (result && result.notes.length > 0) {
          let eIdx = -1;
          for (let i = 0; i < result.notes.length; i++) {
            if (cur >= result.notes[i].startSec) eIdx = i;
            else break;
          }
          if (eIdx >= 0 && eIdx < tabEvents.length) setSelectedEventIdx(eIdx);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playingAudio, loopA, loopB, bars, result, tabEvents.length]);

  // Draw crisp Canvas Waveform + Bar Grid + Chord Badges + A-B Loop Region + Playhead
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || !result) return;
    const dpr = Math.min(window.devicePixelRatio || 2, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(84, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Studio dark background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const dur = Math.max(0.1, result.durationSec);

    // A-B Loop Highlight Region
    if (loopA !== null && loopB !== null && loopB > loopA) {
      const x1 = (loopA / dur) * w;
      const x2 = (loopB / dur) * w;
      ctx.fillStyle = 'rgba(250, 45, 72, 0.22)';
      ctx.fillRect(x1, 0, x2 - x1, h);
      ctx.strokeStyle = '#FA2D48';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, h);
      ctx.moveTo(x2, 0);
      ctx.lineTo(x2, h);
      ctx.stroke();
    } else if (loopA !== null) {
      const x1 = (loopA / dur) * w;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, 0);
      ctx.lineTo(x1, h);
      ctx.stroke();
    }

    // Bar divider lines & top chord strip
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
    ctx.textBaseline = 'top';
    bars.forEach((b, idx) => {
      const bx = (b.startSec / dur) * w;
      ctx.strokeStyle = idx === selectedBarIdx ? 'rgba(250, 45, 72, 0.7)' : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = idx === selectedBarIdx ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx, h);
      ctx.stroke();
      if (bars.length <= 20 || idx % 2 === 0) {
        ctx.fillStyle = idx === selectedBarIdx ? '#FDA4AF' : 'rgba(226, 232, 240, 0.75)';
        ctx.fillText(b.chord, bx + (idx === 0 ? 8 : 4), 4);
      }
    });

    // Waveform amplitude bars
    const peaks = result.waveformPeaks;
    const midY = h * 0.57;
    const maxAmp = h * 0.34;
    const barW = w / peaks.length;
    const playX = (currentTime / dur) * w;

    for (let i = 0; i < peaks.length; i++) {
      const x = i * barW;
      const amp = Math.max(1.5, peaks[i] * maxAmp);
      ctx.fillStyle = x <= playX ? '#38BDF8' : 'rgba(148, 163, 184, 0.45)';
      ctx.fillRect(x, midY - amp, Math.max(1, barW - 0.6), amp * 2);
    }

    // Center hairline
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    // Moving Crimson Playhead
    ctx.strokeStyle = '#FA2D48';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playX, 0);
    ctx.lineTo(playX, h);
    ctx.stroke();
    ctx.fillStyle = '#FA2D48';
    ctx.beginPath();
    ctx.arc(playX, 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }, [result, bars, currentTime, loopA, loopB, selectedBarIdx]);

  // Toggle original audio playback
  const handleToggleAudioPlay = () => {
    const el = audioElRef.current;
    if (!el || !audioUrl) return;
    stopSynthPlayback();
    ensureEqGraph();
    if (eqCtxRef.current?.state === 'suspended') {
      void eqCtxRef.current.resume().catch(() => {});
    }
    if (playingAudio) {
      el.pause();
      setPlayingAudio(false);
    } else {
      if (loopA !== null && loopB !== null && (el.currentTime < loopA || el.currentTime >= loopB)) {
        el.currentTime = loopA;
      }
      void el.play().then(() => setPlayingAudio(true)).catch(() => {});
    }
  };

  // Seek audio on waveform click
  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!result || !audioElRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = frac * result.durationSec;
    audioElRef.current.currentTime = targetSec;
    setCurrentTime(targetSec);
    const bIdx = bars.findIndex((b) => targetSec >= b.startSec && targetSec < b.endSec);
    if (bIdx >= 0) setSelectedBarIdx(bIdx);
  };

  // Audition transcribed score on our real Karplus-Strong Guitar Synth!
  const handleToggleSynthAudition = () => {
    if (playingSynth) {
      stopSynthPlayback();
      return;
    }
    stopAudioPlayback();
    guitarSynth.unlock();

    const beatMs = (60 / bpm) * 1000;
    const beatsPerBar = timeSig === '3/4' ? 3 : 4;

    if (editorView === 'tab' && tabEvents.length > 0) {
      setPlayingSynth(true);
      setSynthPlayEpoch((ep) => ep + 1);
      let idx = selectedEventIdx >= tabEvents.length ? 0 : selectedEventIdx;

      const step = () => {
        if (idx >= tabEvents.length) {
          setPlayingSynth(false);
          return;
        }
        const ev = tabEvents[idx];
        setSelectedEventIdx(idx);
        if (!ev.rest) {
          ev.notes.forEach((n, ni) => {
            guitarSynth.playStringFret(n.s, n.f, { volume: 0.78, delaySec: ni * 0.014, voice });
          });
        }
        const durMs = Math.max(120, ev.beats * beatMs);
        idx += 1;
        synthTimerRef.current = window.setTimeout(step, durMs);
      };
      step();
    } else if (bars.length > 0) {
      setPlayingSynth(true);
      let idx = selectedBarIdx >= bars.length ? 0 : selectedBarIdx;

      const stepBar = () => {
        if (idx >= bars.length) {
          setPlayingSynth(false);
          return;
        }
        const bar = bars[idx];
        setSelectedBarIdx(idx);
        const ch = findChordByName(bar.chord);
        if (ch) {
          guitarSynth.strumChord(ch.frets, { direction: 'down', volume: 0.72, voice });
        }
        idx += 1;
        synthTimerRef.current = window.setTimeout(stepBar, beatMs * beatsPerBar);
      };
      stepBar();
    }
  };

  // Tap BPM estimator
  const handleTapBpm = () => {
    const now = performance.now();
    const arr = tapTimesRef.current.filter((ts) => now - ts < 2500);
    arr.push(now);
    tapTimesRef.current = arr.slice(-6);
    if (arr.length >= 2) {
      let sum = 0;
      for (let i = 1; i < arr.length; i++) sum += arr[i] - arr[i - 1];
      const avgMs = sum / (arr.length - 1);
      const nextBpm = Math.max(48, Math.min(180, Math.round(60000 / avgMs)));
      setBpm(nextBpm);
    }
  };

  // Edit chord at selected bar
  const updateBarChord = (barIdx: number, nextChord: string) => {
    setBars((prev) => prev.map((b, i) => (i === barIdx ? { ...b, chord: nextChord, confidence: 1.0 } : b)));
    guitarSynth.unlock();
    const ch = findChordByName(nextChord);
    if (ch) guitarSynth.strumChord(ch.frets, { direction: 'down', volume: 0.72, voice });
  };

  // Edit selected TAB note (string / fret / beats)
  const updateSelectedTabNote = (patch: { s?: number; f?: number; beats?: number; rest?: boolean }) => {
    setTabEvents((prev) =>
      prev.map((ev, idx) => {
        if (idx !== selectedEventIdx) return ev;
        if (patch.rest !== undefined) {
          return { ...ev, rest: patch.rest };
        }
        const curNote = ev.notes[0] ?? { s: 3, f: 0, finger: 1 };
        const nextS = patch.s !== undefined ? Math.max(0, Math.min(5, patch.s)) : curNote.s;
        const nextF = patch.f !== undefined ? Math.max(0, Math.min(15, patch.f)) : curNote.f;
        const nextMidi = (OPEN_STRING_MIDI[nextS] ?? 40) + nextF;
        const pcName = CHROMATIC_SHARP[((nextMidi % 12) + 12) % 12];
        guitarSynth.unlock();
        guitarSynth.playStringFret(nextS, nextF, { volume: 0.78, voice });
        return {
          ...ev,
          rest: false,
          beats: patch.beats ?? ev.beats,
          notes: [{ ...curNote, s: nextS, f: nextF }],
          label: pcName,
        };
      })
    );
  };

  const handleInsertTabNote = () => {
    setTabEvents((prev) => {
      const ref = prev[selectedEventIdx];
      const inserted: TabNoteEvent = {
        barNumber: ref?.barNumber ?? 1,
        measureIndex: ref?.measureIndex ?? 0,
        beats: 1,
        notes: [{ s: 3, f: 0 }],
        label: 'G',
      };
      const next = [...prev];
      next.splice(selectedEventIdx + 1, 0, inserted);
      return next;
    });
    setSelectedEventIdx((i) => i + 1);
  };

  const handleDeleteTabNote = () => {
    if (tabEvents.length <= 1) return;
    setTabEvents((prev) => prev.filter((_, i) => i !== selectedEventIdx));
    setSelectedEventIdx((i) => Math.max(0, i - 1));
  };

  // Save directly into App Library & launch Practice Player!
  const handleSaveToLibrary = () => {
    const chords = bars.length > 0 ? bars.map((b) => b.chord) : ['C', 'G', 'Am', 'F'];
    const created = addCustomSong({
      title: songTitle.trim() || t('我的扒谱作品', 'My Transcribed Chart'),
      artist: songArtist.trim() || t('AI 扒谱工作台', 'FretGlow Transcriber'),
      key: songKey,
      bpm,
      timeSig,
      chords,
      tabEvents: tabEvents.length > 0 ? tabEvents : undefined,
      capo,
    });
    navigate(`/practice/${created.id}`);
  };

  const handleCopyAscii = async () => {
    const txt = exportTabToAscii(songTitle || '指板光扒谱', bpm, songKey, capo, tabEvents, bars);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedToast(t('已复制 ASCII 六线谱 + 和弦进行', 'Copied ASCII TAB & Chords'));
      window.setTimeout(() => setCopiedToast(null), 2200);
    } catch {
      downloadTextFile(`${songTitle || 'fretglow-tab'}.txt`, txt);
    }
  };

  const handleDownloadAscii = () => {
    const txt = exportTabToAscii(songTitle || '指板光扒谱', bpm, songKey, capo, tabEvents, bars);
    downloadTextFile(`${songTitle || 'fretglow-tab'}.txt`, txt);
  };

  const handleDownloadChordPro = () => {
    const cho = exportChordsToChordPro(songTitle || '指板光扒谱', songArtist || '自扒曲谱', songKey, bpm, capo, bars);
    downloadTextFile(`${songTitle || 'fretglow-chords'}.cho`, cho);
  };

  const selectedBar = bars[selectedBarIdx] ?? null;
  const selectedTabEvent = tabEvents[selectedEventIdx] ?? null;
  const selectedTabNote = selectedTabEvent?.notes[0] ?? null;

  const quickDiatonicChords = useMemo(
    () => ['C', 'Dm', 'Em', 'F', 'Fmaj7', 'G', 'G7', 'Am', 'D', 'A', 'E', 'Bm', 'C#m', 'F#m'],
    []
  );

  return (
    <div className="space-y-4 pb-6">
      {/* Hidden native pitch-preserving audio element */}
      {audioUrl && (
        <audio
          ref={audioElRef}
          src={audioUrl}
          preload="auto"
          onEnded={() => setPlayingAudio(false)}
          className="hidden"
        />
      )}

      {/* Hero Header */}
      <div className="pt-0.5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[var(--accent)]">
            {t('本地 DSP 引擎 · 零上传 · 永久免费', 'ON-DEVICE DSP · OFFLINE READY · FREE')}
          </div>
          <h1 className="ios-large-title mt-0.5">{t('智能扒谱工作台', 'Guitar Transcriber')}</h1>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {t(
              '导入歌曲或录音 → 自动识 BPM、和弦与六线谱 → 0.5× 变速不变调精扒 → 一键存入曲谱库跟弹',
              'Import audio or record mic → auto-detect BPM, chords & 6-line TAB → 0.5× pitch-locked slowdown → save to library'
            )}
          </p>
        </div>
      </div>

      {/* Section 1: 3-Way Audio Intake Card */}
      <section className="ios-group p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Import Local Audio/Video */}
          <label
            data-testid="transcribe-file-drop"
            className="flex items-center gap-3 p-3 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent)]/25 cursor-pointer hover:brightness-95 active:scale-[0.99] transition"
          >
            <input
              type="file"
              accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.mov,.m4v,.3gp"
              onChange={(e) => void handleAudioFileUpload(e)}
              className="hidden"
            />
            <span className="w-10 h-10 rounded-[12px] bg-[var(--accent)] text-white inline-flex items-center justify-center shrink-0 shadow-sm">
              <Upload className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[var(--text-primary)]">
                {t('导入本地音频 / 视频', 'Import Audio / Video')}
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                {t('支持 MP3 / WAV / M4A / MP4 / MOV · 本地秒抽音轨', 'MP3, WAV, M4A, MP4, MOV · 100% local')}
              </div>
            </div>
          </label>

          {/* Live Mic Record & Transcribe */}
          <button
            type="button"
            data-testid="transcribe-mic-btn"
            onClick={() => void handleToggleRecord()}
            className={`flex items-center gap-3 p-3 rounded-[14px] border text-left active:scale-[0.99] transition ${
              recording
                ? 'bg-rose-500/15 border-rose-500 text-rose-500'
                : 'bg-[var(--bg-soft)] border-[var(--border-subtle)] hover:border-[var(--accent)]/40'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-[12px] inline-flex items-center justify-center shrink-0 ${
                recording ? 'bg-rose-500 text-white animate-pulse' : 'bg-sky-500 text-white'
              }`}
            >
              {recording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                <span>
                  {recording
                    ? t(`正在录音 ${formatClock(recordSec)}（点击结束并扒谱）`, `Recording ${formatClock(recordSec)} (Tap to stop)`)
                    : t('麦克风弹唱 / 哼唱实时扒谱', 'Record Guitar / Hum Live')}
                </span>
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)] truncate">
                {recording && livePitch
                  ? t(
                      `实时音高：${livePitch.noteName}${livePitch.octave} (${Math.round(livePitch.frequency)} Hz)`,
                      `Live pitch: ${livePitch.noteName}${livePitch.octave} (${Math.round(livePitch.frequency)} Hz)`
                    )
                  : t('对着手机弹吉他或放原曲，录完自动出和弦和六线谱', 'Play guitar or song near mic to transcribe')}
              </div>
            </div>
          </button>
        </div>

        {/* 1-Tap Built-in Demo Transcribe Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11.5px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
            {t('没带音频？1 键真声试扒：', 'Try instant demo:')}
          </span>
          {(
            [
              { id: 'canon-arp', zh: '卡农 C 调分解', en: 'Canon Arpeggio' },
              { id: 'pop-1645', zh: '晴天 1645 扫弦', en: 'Pop 1-6-4-5 Strum' },
              { id: 'pentatonic-solo', zh: 'Am 五声音阶 Solo', en: 'Am Pentatonic Solo' },
            ] as const
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`transcribe-demo-${d.id}`}
              onClick={() => handleRunDemo(d.id)}
              className="h-7 px-2.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[11.5px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95 transition"
            >
              {lang === 'zh' ? d.zh : d.en}
            </button>
          ))}
        </div>

        {analyzing && (
          <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 rounded-[10px]">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
            <span>{t('正在执行 Goertzel 和声频谱 + YIN 旋律六线谱分析…', 'Running Chroma + YIN TAB analysis…')}</span>
          </div>
        )}
        {statusMsg && !analyzing && (
          <div
            data-testid="transcribe-status"
            className="text-[12px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-[10px]"
          >
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-medium text-rose-600 dark:text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-[10px]">
            <span>{errorMsg}</span>
            {hasNativeIosMic() && errorMsg.includes('麦克风') && (
              <button
                type="button"
                onClick={() => openNativeIosSettings()}
                className="shrink-0 px-2.5 py-1 rounded-full bg-rose-500 text-white text-[11px] font-bold"
              >
                {t('去系统设置开启', 'Open Settings')}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Pro Slow-Down Waveform & EQ Deck (Visible once audio loaded) */}
      {result && (
        <>
          <section className="ios-group p-3.5 space-y-3">
            {/* Interactive Waveform Canvas */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {t('波形时间轴（点按任意位置跳转精听）', 'Waveform Timeline (Tap to seek)')}
                </span>
                <span className="font-readout font-semibold text-[var(--text-secondary)]">
                  {formatClock(currentTime)} / {formatClock(result.durationSec)}
                </span>
              </div>
              <canvas
                ref={waveCanvasRef}
                data-testid="transcribe-waveform"
                onClick={handleWaveformClick}
                className="w-full h-[92px] rounded-[12px] cursor-pointer block border border-slate-700/40"
              />
            </div>

            {/* Primary Transport: Play Original Audio + Audition Transcribed TAB + Jump ±2s */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="transcribe-play-audio"
                onClick={handleToggleAudioPlay}
                className="h-10 px-4 rounded-full bg-[var(--accent)] text-white text-[13px] font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                {playingAudio ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                <span>{playingAudio ? t('暂停原曲', 'Pause Audio') : t('播放原曲', 'Play Audio')}</span>
              </button>

              <button
                type="button"
                data-testid="transcribe-play-synth"
                onClick={handleToggleSynthAudition}
                className={`h-10 px-3.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 border active:scale-95 transition ${
                  playingSynth
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                {playingSynth ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4 text-[var(--accent)]" />}
                <span>{playingSynth ? t('停止试听', 'Stop TAB') : t('试听扒出的谱', 'Audition TAB')}</span>
              </button>

              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (!audioElRef.current) return;
                    const t2 = Math.max(0, audioElRef.current.currentTime - 2);
                    audioElRef.current.currentTime = t2;
                    setCurrentTime(t2);
                  }}
                  className="h-8 px-2.5 rounded-[9px] bg-[var(--bg-soft)] text-[11.5px] font-bold text-[var(--text-secondary)] active:scale-95"
                >
                  -2s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!audioElRef.current) return;
                    const t2 = Math.min(result.durationSec, audioElRef.current.currentTime + 2);
                    audioElRef.current.currentTime = t2;
                    setCurrentTime(t2);
                  }}
                  className="h-8 px-2.5 rounded-[9px] bg-[var(--bg-soft)] text-[11.5px] font-bold text-[var(--text-secondary)] active:scale-95"
                >
                  +2s
                </button>
              </div>
            </div>

            {/* Pitch-Preserving Slow-Down Speed + A-B Loop Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]/70">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] font-bold text-[var(--text-muted)] mr-1">
                  {t('变速不变调', 'Speed')}
                </span>
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setPlaybackRate(sp)}
                    className={`h-7 px-2 rounded-[8px] text-[11.5px] font-bold font-readout transition ${
                      playbackRate === sp
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setLoopA(currentTime)}
                  className={`h-7 px-2 rounded-[8px] text-[11px] font-bold inline-flex items-center gap-1 ${
                    loopA !== null ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Repeat className="w-3 h-3" />
                  {loopA !== null ? `A ${formatClock(loopA)}` : t('设 A 点', 'Set A')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const a = loopA ?? Math.max(0, currentTime - 3);
                    const b = currentTime > a + 0.3 ? currentTime : Math.min(result.durationSec, a + 4);
                    setLoopA(a);
                    setLoopB(b);
                  }}
                  className={`h-7 px-2 rounded-[8px] text-[11px] font-bold ${
                    loopB !== null ? 'bg-rose-500/15 text-rose-500' : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                  }`}
                >
                  {loopB !== null ? `B ${formatClock(loopB)}` : t('设 B 点', 'Set B')}
                </button>
                {(loopA !== null || loopB !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoopA(null);
                      setLoopB(null);
                    }}
                    className="h-7 px-2 rounded-[8px] bg-[var(--bg-soft)] text-[11px] font-bold text-[var(--text-muted)]"
                  >
                    {t('清循环', 'Clear')}
                  </button>
                )}
              </div>
            </div>

            {/* Real-Time Guitar Stem EQ Isolation Presets */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[var(--border-subtle)]/70">
              <span className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 mr-0.5">
                <Sliders className="w-3 h-3" />
                {t('听音滤波', 'EQ Focus')}
              </span>
              {(
                [
                  { id: 'full', zh: '原声全频', en: 'Full' },
                  { id: 'guitar', zh: '突出吉他中频', en: 'Guitar Mid' },
                  { id: 'bass', zh: '听低音根音', en: 'Bass Root' },
                  { id: 'vocal-cut', zh: '降人声听伴奏', en: 'Vocal Cut' },
                ] as const
              ).map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setEqPreset(eq.id)}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition ${
                    eqPreset === eq.id
                      ? 'bg-sky-500 text-white'
                      : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lang === 'zh' ? eq.zh : eq.en}
                </button>
              ))}
            </div>
          </section>

          {/* Section 3: Key, Capo, BPM & Fret Position Controls */}
          <section className="ios-group p-3.5 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="px-3 py-2 rounded-[12px] bg-[var(--bg-soft)] flex items-center justify-between">
                <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">{t('识别调性', 'Key')}</span>
                <select
                  value={songKey}
                  onChange={(e) => setSongKey(e.target.value)}
                  className="bg-transparent text-[14px] font-extrabold text-[var(--accent)] font-readout focus:outline-none"
                >
                  {['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Am', 'Em', 'Dm', 'Bm', 'F#m'].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="px-3 py-2 rounded-[12px] bg-[var(--bg-soft)] flex items-center justify-between">
                <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">{t('变调夹', 'Capo')}</span>
                <select
                  value={capo}
                  onChange={(e) => setCapo(Number(e.target.value))}
                  className="bg-transparent text-[13.5px] font-extrabold text-sky-600 dark:text-sky-400 font-readout focus:outline-none"
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
                    <option key={c} value={c}>
                      {c === 0 ? t('不夹', '0') : t(`${c} 品`, `Fret ${c}`)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="px-2.5 py-1.5 rounded-[12px] bg-[var(--bg-soft)] flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">BPM</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.max(48, v - 1))}
                    className="w-6 h-6 rounded-md bg-[var(--bg-card)] text-[12px] font-bold"
                  >
                    -
                  </button>
                  <span className="text-[13.5px] font-extrabold font-readout text-[var(--text-primary)] w-7 text-center">
                    {bpm}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.min(180, v + 1))}
                    className="w-6 h-6 rounded-md bg-[var(--bg-card)] text-[12px] font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="px-2.5 py-1.5 rounded-[12px] bg-[var(--bg-soft)] flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={handleTapBpm}
                  className="h-6 px-2 rounded-md bg-[var(--bg-card)] text-[11px] font-bold text-[var(--text-primary)] active:scale-95"
                >
                  {t('连点测速', 'Tap')}
                </button>
                <button
                  type="button"
                  onClick={() => setTimeSig((ts) => (ts === '4/4' ? '3/4' : '4/4'))}
                  className="h-6 px-2 rounded-md bg-[var(--bg-card)] text-[11px] font-bold font-readout text-[var(--accent)]"
                >
                  {timeSig}
                </button>
              </div>
            </div>

            {/* Fret Position Pref + Re-Align Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-[var(--text-muted)]">{t('六线谱把位：', 'Fret Zone:')}</span>
                {(
                  [
                    { id: 'open', zh: '开放 0–4品', en: 'Open 0–4' },
                    { id: 'mid', zh: '中把位 5–9品', en: 'Mid 5–9' },
                    { id: 'high', zh: '高把位 7–12品', en: 'High 7–12' },
                  ] as const
                ).map((zp) => (
                  <button
                    key={zp.id}
                    type="button"
                    onClick={() => setPosPref(zp.id)}
                    className={`h-6 px-2 rounded-full font-semibold ${
                      posPref === zp.id
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'bg-[var(--bg-soft)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lang === 'zh' ? zp.zh : zp.en}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleReAnalyze}
                className="h-7 px-3 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[11.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1 hover:border-[var(--accent)] active:scale-95"
              >
                <Wand2 className="w-3 h-3 text-[var(--accent)]" />
                {t('按当前速度/把位重排', 'Re-Align Grid')}
              </button>
            </div>
          </section>

          {/* Section 4: Switchable Chord Sheet / Scrolling 6-Line TAB + Jianpu Editor */}
          <section className="space-y-3">
            <IosSegmentedControl
              value={editorView}
              onChange={setEditorView}
              options={[
                { value: 'chords', label: t(`和弦弹唱谱 (${bars.length} 小节)`, `Chords (${bars.length} bars)`) },
                { value: 'tab', label: t(`旋律六线谱 + 简谱 (${tabEvents.length} 音)`, `TAB + Jianpu (${tabEvents.length})`) },
              ]}
            />

            {editorView === 'chords' ? (
              <div className="ios-group p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                    {t('逐小节和弦网格（点击试听、跳转并微调）', 'Bar-by-Bar Chord Grid (Tap to audition & edit)')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const last = bars[bars.length - 1];
                        const dur = last ? Math.max(1, last.endSec - last.startSec) : 2.5;
                        setBars((prev) => [
                          ...prev,
                          {
                            bar: prev.length + 1,
                            startSec: last?.endSec ?? 0,
                            endSec: (last?.endSec ?? 0) + dur,
                            chord: last?.chord ?? 'C',
                            confidence: 1,
                            bassNote: 'C',
                            chroma: new Array(12).fill(0),
                          },
                        ]);
                      }}
                      className="h-7 px-2 rounded-lg bg-[var(--bg-soft)] text-[11.5px] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> {t('加小节', 'Add Bar')}
                    </button>
                  </div>
                </div>

                {/* 4-column responsive bar grid */}
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2" data-testid="transcribe-chord-grid">
                  {bars.map((b, idx) => {
                    const isSelected = idx === selectedBarIdx;
                    return (
                      <button
                        key={b.bar}
                        type="button"
                        onClick={() => {
                          setSelectedBarIdx(idx);
                          if (audioElRef.current) {
                            audioElRef.current.currentTime = b.startSec;
                            setCurrentTime(b.startSec);
                          }
                          guitarSynth.unlock();
                          const ch = findChordByName(b.chord);
                          if (ch) guitarSynth.strumChord(ch.frets, { direction: 'down', volume: 0.72, voice });
                        }}
                        className={`rounded-[12px] p-2 text-left border transition active:scale-95 ${
                          isSelected
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                            : 'bg-[var(--bg-soft)] text-[var(--text-primary)] border-transparent hover:border-[var(--accent)]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[9.5px] opacity-75 font-readout">
                          <span>#{b.bar}</span>
                          <span>{Math.round(b.confidence * 100)}%</span>
                        </div>
                        <div className="text-[16px] font-extrabold font-readout tracking-tight mt-0.5 truncate">
                          {b.chord}
                        </div>
                        <div className="text-[9.5px] opacity-75 truncate">
                          {t(`根 ${b.bassNote}`, `B:${b.bassNote}`)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Chord Quick-Editor for Selected Bar */}
                {selectedBar && (
                  <div className="p-3 rounded-[14px] bg-[var(--bg-soft)]/80 border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-bold text-[var(--text-primary)]">
                        {t(
                          `微调第 ${selectedBar.bar} 小节和弦（当前：${selectedBar.chord}）`,
                          `Edit Bar #${selectedBar.bar} (Current: ${selectedBar.chord})`
                        )}
                      </span>
                      {bars.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setBars((prev) =>
                              prev
                                .filter((_, i) => i !== selectedBarIdx)
                                .map((b, i) => ({ ...b, bar: i + 1 }))
                            );
                            setSelectedBarIdx((i) => Math.max(0, i - 1));
                          }}
                          className="text-[11px] font-semibold text-rose-500 inline-flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" /> {t('删此小节', 'Remove')}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {quickDiatonicChords.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateBarChord(selectedBarIdx, c)}
                          className={`h-7 px-2.5 rounded-[8px] text-[12px] font-bold font-readout transition ${
                            selectedBar.chord === c
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>

                    {/* Custom Root + Quality Selector */}
                    <div className="flex items-center gap-2 pt-1 text-[11.5px]">
                      <span className="text-[var(--text-muted)] font-semibold">{t('任意和弦：', 'Any chord:')}</span>
                      <select
                        value={selectedBar.chord.match(/^([A-G]#?)/)?.[1] ?? 'C'}
                        onChange={(e) => {
                          const suf = selectedBar.chord.replace(/^[A-G]#?/, '');
                          updateBarChord(selectedBarIdx, `${e.target.value}${suf}`);
                        }}
                        className="h-7 px-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] font-bold font-readout"
                      >
                        {CHROMATIC_SHARP.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <select
                        value={selectedBar.chord.replace(/^[A-G]#?/, '')}
                        onChange={(e) => {
                          const root = selectedBar.chord.match(/^([A-G]#?)/)?.[1] ?? 'C';
                          updateBarChord(selectedBarIdx, `${root}${e.target.value}`);
                        }}
                        className="h-7 px-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] font-bold font-readout"
                      >
                        {QUICK_CHORD_SUFFIXES.map((s) => (
                          <option key={s || 'maj'} value={s}>
                            {s || 'Maj'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3" data-testid="transcribe-tab-section">
                {tabEvents.length > 0 ? (
                  <>
                    <ScrollingTabJianpu
                      events={tabEvents}
                      activeIdx={selectedEventIdx}
                      playing={playingSynth || playingAudio}
                      bpm={bpm}
                      timeSig={timeSig}
                      voice={voice}
                      lang={lang}
                      playEpoch={synthPlayEpoch}
                      showSolfegeBar={false}
                      compact
                      titleZh="扒谱生成 · 简谱 + 六线谱（点击音符微调品位）"
                      titleEn="Transcribed · Jianpu + 6-Line TAB"
                      onSelectEvent={(idx) => {
                        setSelectedEventIdx(idx);
                        const ev = tabEvents[idx];
                        if (ev && !ev.rest && ev.notes.length > 0) {
                          guitarSynth.unlock();
                          ev.notes.forEach((n) => guitarSynth.playStringFret(n.s, n.f, { volume: 0.78, voice }));
                        }
                      }}
                    />

                    {/* Per-Note Interactive Fretboard Micro-Editor */}
                    {selectedTabEvent && (
                      <div className="ios-group p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedEventIdx((i) => Math.max(0, i - 1))}
                              className="w-7 h-7 rounded-lg bg-[var(--bg-soft)] inline-flex items-center justify-center"
                              aria-label="Prev note"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                              {t(
                                `第 ${selectedEventIdx + 1}/${tabEvents.length} 音 · ${
                                  selectedTabEvent.rest
                                    ? '休止符'
                                    : `${6 - (selectedTabNote?.s ?? 3)}弦 ${selectedTabNote?.f ?? 0}品`
                                }`,
                                `Note ${selectedEventIdx + 1}/${tabEvents.length}`
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedEventIdx((i) => Math.min(tabEvents.length - 1, i + 1))}
                              className="w-7 h-7 rounded-lg bg-[var(--bg-soft)] inline-flex items-center justify-center"
                              aria-label="Next note"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleInsertTabNote}
                              className="h-7 px-2 rounded-lg bg-[var(--bg-soft)] text-[11px] font-bold inline-flex items-center gap-0.5"
                            >
                              <Plus className="w-3 h-3" /> {t('插音', 'Insert')}
                            </button>
                            <button
                              type="button"
                              onClick={handleDeleteTabNote}
                              className="h-7 px-2 rounded-lg bg-rose-500/10 text-rose-500 text-[11px] font-bold inline-flex items-center gap-0.5"
                            >
                              <Trash2 className="w-3 h-3" /> {t('删除', 'Del')}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                          {/* String Selector (1弦..6弦) */}
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[var(--bg-soft)]">
                            <span className="font-semibold text-[var(--text-muted)]">{t('弦位', 'String')}</span>
                            <div className="flex gap-1">
                              {[5, 4, 3, 2, 1, 0].map((sIdx) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={() => updateSelectedTabNote({ s: sIdx })}
                                  className={`w-6 h-6 rounded-md text-[11px] font-bold ${
                                    !selectedTabEvent.rest && selectedTabNote?.s === sIdx
                                      ? 'bg-[var(--accent)] text-white'
                                      : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                                  }`}
                                >
                                  {6 - sIdx}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Fret Selector */}
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[var(--bg-soft)]">
                            <span className="font-semibold text-[var(--text-muted)]">{t('品格', 'Fret')}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateSelectedTabNote({ f: Math.max(0, (selectedTabNote?.f ?? 0) - 1) })}
                                className="w-6 h-6 rounded-md bg-[var(--bg-card)] font-bold"
                              >
                                -
                              </button>
                              <span className="w-8 text-center font-readout font-extrabold text-[var(--accent)]">
                                {selectedTabNote?.f ?? 0}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateSelectedTabNote({ f: Math.min(15, (selectedTabNote?.f ?? 0) + 1) })}
                                className="w-6 h-6 rounded-md bg-[var(--bg-card)] font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Beat Duration */}
                          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[var(--bg-soft)]">
                            <span className="font-semibold text-[var(--text-muted)]">{t('拍数', 'Beats')}</span>
                            <div className="flex gap-1">
                              {[0.5, 1, 1.5, 2].map((bt) => (
                                <button
                                  key={bt}
                                  type="button"
                                  onClick={() => updateSelectedTabNote({ beats: bt })}
                                  className={`px-1.5 h-6 rounded-md text-[11px] font-bold font-readout ${
                                    selectedTabEvent.beats === bt
                                      ? 'bg-sky-500 text-white'
                                      : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                                  }`}
                                >
                                  {bt}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="ios-group p-6 text-center text-[13px] text-[var(--text-muted)] space-y-2">
                    <div>
                      {t(
                        '该片段为纯伴奏和弦或人声混响较重，暂未分离出清晰单音主旋律。可切换到「和弦弹唱谱」查看完整小节和弦，或开启「突出吉他中频」慢放听扒。',
                        'No clear single-note lead line detected in this mix. Switch to Chords view or use Guitar Mid EQ + 0.5× slowdown.'
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 5: Save to App Library & Export ASCII TAB / ChordPro */}
          <section className="ios-group p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder={t('给这份扒谱起个曲名…', 'Song title…')}
                className="h-9 px-3 ios-search-field text-[13.5px]"
              />
              <input
                value={songArtist}
                onChange={(e) => setSongArtist(e.target.value)}
                placeholder={t('原唱 / 备注（选填）', 'Artist / notes (optional)')}
                className="h-9 px-3 ios-search-field text-[13.5px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="transcribe-save-btn"
                onClick={handleSaveToLibrary}
                className="flex-1 min-w-[190px] h-11 px-4 rounded-full bg-[var(--accent)] text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition"
              >
                <Save className="w-4 h-4" />
                <span>{t('保存到我的曲谱并跟弹', 'Save to Library & Play')}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyAscii()}
                className="h-11 px-3.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[12.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 active:scale-95 transition"
              >
                {copiedToast ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copiedToast ? t('已复制', 'Copied') : t('复制六线谱', 'Copy TAB')}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadAscii}
                className="h-11 px-3.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[12.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 active:scale-95 transition"
              >
                <Download className="w-4 h-4" />
                <span>.txt</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadChordPro}
                className="h-11 px-3.5 rounded-full bg-[var(--bg-soft)] border border-[var(--border-subtle)] text-[12.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5 active:scale-95 transition"
              >
                <Download className="w-4 h-4" />
                <span>.cho</span>
              </button>
            </div>
          </section>
        </>
      )}

      {/* Helpful empty-state guide before audio is loaded */}
      {!result && !analyzing && (
        <section className="ios-group p-4 space-y-2.5 text-[12.5px] text-[var(--text-secondary)]">
          <div className="font-bold text-[13.5px] text-[var(--text-primary)] flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4 text-[var(--accent)]" />
            {t('专业扒谱三步法（完全免费、离线可用）', '3-Step Pro Transcription Workflow')}
          </div>
          <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
            <li>
              <strong className="text-[var(--text-primary)]">{t('导入歌曲或录一段：', 'Import or record: ')}</strong>
              {t('手机里任意 MP3 / M4A / 抖音录屏 MP4 都能直接拆解，或点上方「1 键真声试扒」马上看效果。', 'Drop any MP3/WAV/M4A/MP4 or tap a built-in demo above.')}
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">{t('变速不变调 + 听低音根音：', 'Slowdown + Bass Root EQ: ')}</strong>
              {t('遇到快速 Solo 或抓不准的和弦，开 0.5× 慢放 +「听低音根音」+ A-B 循环，一耳朵听清根音。', 'Use 0.5× pitch-locked slowdown, Bass Root EQ, and A-B looping to lock every chord.')}
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">{t('微调并一键存入曲谱库：', 'Refine & play along: ')}</strong>
              {t('点任意小节或六线谱音符即时试听修改，点保存直接进入红线跟弹 + 变调夹换调！', 'Tap any bar or TAB note to tweak, then save directly to your Practice Library.')}
            </li>
          </ol>
        </section>
      )}
    </div>
  );
};
