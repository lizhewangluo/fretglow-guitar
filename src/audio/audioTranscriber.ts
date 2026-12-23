/**
 * Local Pure-TypeScript Guitar Audio Transcription Engine (扒谱核心 DSP 引擎)
 *
 * 100% client-side (zero backend latency, works offline on Web / Android APK / iOS IPA):
 * - AudioContext PCM decoding + 16-bit WAV encoder (enables native pitch-preserving 0.5x–1.0x slowdown)
 * - Spectral/energy onset BPM & beat-grid estimator
 * - Multi-octave 37-semitone Goertzel 12-bin Chromagram + Bass-weighted chord recognizer
 * - Key detection & beginner-friendly Capo fret recommender
 * - Frame-wise YIN pitch tracker + onset segmentation + Viterbi guitar fretboard fingering optimizer
 * - Built-in Karplus-Strong demo audio synthesizer (1-tap live transcription showcase)
 * - Standard 6-line ASCII TAB & ChordPro exporters
 */

import { detectPitchYIN } from './pitchDetector';
import { midiToFreq, OPEN_STRING_MIDI } from './guitarSynth';
import { CHROMATIC_SHARP } from '../data/musicTheory';
import type { TabNoteEvent } from '../data/curriculumTypes';
import { extractAudioFromVideo, isIsoBmffContainer } from './videoAudioExtractor';

export type FretPositionPref = 'open' | 'mid' | 'high';
export type TranscribeDemoId = 'canon-arp' | 'pop-1645' | 'pentatonic-solo';

export interface TranscribeBar {
  bar: number;
  startSec: number;
  endSec: number;
  chord: string;
  confidence: number; // 0..1
  bassNote: string;
  chroma: number[]; // length 12
}

export interface TranscribedNote {
  id: string;
  startSec: number;
  durationSec: number;
  midi: number;
  stringIdx: number; // 0 = 6E .. 5 = 1e
  fret: number; // 0..15
  finger: number; // 0 = open, 1..4
  clarity: number;
  bar: number;
  beat: number;
}

export interface TranscriptionResult {
  durationSec: number;
  bpm: number;
  offsetSec: number;
  timeSig: '4/4' | '3/4';
  estimatedKey: string;
  suggestedCapo: number;
  suggestedPlayKey: string;
  bars: TranscribeBar[];
  notes: TranscribedNote[];
  tabEvents: TabNoteEvent[];
  waveformPeaks: Float32Array;
  sampleRate: number;
}

export interface TranscribeOptions {
  overrideBpm?: number;
  timeSig?: '4/4' | '3/4';
  positionPref?: FretPositionPref;
  maxAnalyzeSec?: number;
}

const MAJOR_SCALE_PCS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_SCALE_PCS = [0, 2, 3, 5, 7, 8, 10];

interface ChordTemplate {
  suffix: string;
  ivs: number[];
  weights: number[];
  penalty: number;
}

const CHORD_TEMPLATES: ChordTemplate[] = [
  { suffix: '', ivs: [0, 4, 7], weights: [1.38, 1.08, 1.05], penalty: 0.0 },
  { suffix: 'm', ivs: [0, 3, 7], weights: [1.38, 1.12, 1.05], penalty: 0.01 },
  { suffix: '7', ivs: [0, 4, 7, 10], weights: [1.22, 0.94, 0.92, 0.88], penalty: 0.08 },
  { suffix: 'maj7', ivs: [0, 4, 7, 11], weights: [1.22, 0.94, 0.92, 0.88], penalty: 0.09 },
  { suffix: 'm7', ivs: [0, 3, 7, 10], weights: [1.22, 0.98, 0.92, 0.88], penalty: 0.08 },
  { suffix: 'sus4', ivs: [0, 5, 7], weights: [1.25, 0.95, 1.0], penalty: 0.16 },
  { suffix: '5', ivs: [0, 7], weights: [1.25, 1.05], penalty: 0.15 },
];

const GUITAR_FRIENDLY_KEYS = [
  { key: 'C', rootPc: 0, isMinor: false },
  { key: 'G', rootPc: 7, isMinor: false },
  { key: 'D', rootPc: 2, isMinor: false },
  { key: 'Am', rootPc: 9, isMinor: true },
  { key: 'Em', rootPc: 4, isMinor: true },
];

/** Mix stereo/multi-channel AudioBuffer down to normalized mono Float32Array */
export function mixToMono(buffer: AudioBuffer, maxSec = 180): Float32Array {
  const sr = buffer.sampleRate;
  const maxSamples = Math.min(buffer.length, Math.floor(maxSec * sr));
  const out = new Float32Array(maxSamples);
  const chCount = buffer.numberOfChannels;
  for (let c = 0; c < chCount; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < maxSamples; i++) {
      out[i] += ch[i] / chCount;
    }
  }
  return out;
}

/** Downsample mono audio cleanly to target rate (~22050 Hz) for fast mobile DSP */
function downsampleMono(
  samples: Float32Array,
  srcRate: number,
  targetRate = 22050
): { data: Float32Array; sr: number } {
  if (srcRate <= targetRate + 100) {
    return { data: samples, sr: srcRate };
  }
  const ratio = srcRate / targetRate;
  const outLen = Math.floor(samples.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    const count = Math.max(1, end - start);
    for (let j = start; j < end; j++) sum += samples[j];
    out[i] = sum / count;
  }
  return { data: out, sr: targetRate };
}

function decodeArrayBufferWithWebAudio(ctx: AudioContext, arr: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    const ok = (buf: AudioBuffer) => {
      if (!settled) {
        settled = true;
        resolve(buf);
      }
    };
    const fail = (err: unknown) => {
      if (!settled) {
        settled = true;
        reject(err instanceof Error ? err : new Error('音频解码失败'));
      }
    };
    try {
      const p = ctx.decodeAudioData(arr.slice(0), ok, fail);
      if (p && typeof p.then === 'function') {
        p.then(ok, fail);
      }
    } catch (err) {
      fail(err);
    }
  });
}

/**
 * Decode user uploaded audio/video File or Blob into Web Audio AudioBuffer.
 *
 * iPhone `.mov` / `.mp4` / Screen Recording support:
 * - Sniffs the first 32 bytes BEFORE allocating full file RAM!
 * - For QuickTime `.mov` & `.mp4` videos, extracts ONLY the audio track via pure-TS chunk-sliced ISOBMFF demuxer
 *   (AAC -> hardware-decodable ADTS `.aac` + clean audio-only `.m4a` fallback; PCM -> standard 16-bit WAV),
 *   fixing iOS Safari / WKWebView `EncodingError` and avoiding OOM crashes on large 4K videos.
 */
export async function decodeAudioFileToBuffer(file: Blob): Promise<AudioBuffer> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const sniff = await isIsoBmffContainer(file);

    // Fast path for iPhone `.mov` / `.mp4` / `.m4v` video containers:
    // Extract ONLY the tiny audio track first (zero full-video RAM spike, works natively on iOS Safari!).
    if (sniff.isVideoPreferred) {
      let silentVideoDetected = false;
      try {
        const extracted = await extractAudioFromVideo(file);
        if (extracted.hasMoov && !extracted.hasAudioTrack) {
          silentVideoDetected = true;
        }
        for (const cand of extracted.candidates) {
          try {
            return await decodeArrayBufferWithWebAudio(ctx, cand.buffer);
          } catch {
            // Try next candidate (e.g., ADTS AAC -> clean audio-only M4A)
          }
        }
      } catch {
        // Fall through to native decode attempt if file size is safe
      }
      if (silentVideoDetected) {
        throw new Error('该视频不含声音轨道（可能是静音录屏），请导入带声音的视频或 MP3 / M4A 音频');
      }
    }

    // Standard native Web Audio decode for MP3 / WAV / M4A / OGG / FLAC / WebM (skip if huge video > 80 MB)
    if (file.size <= 80 * 1024 * 1024) {
      try {
        const arr = await file.arrayBuffer();
        return await decodeArrayBufferWithWebAudio(ctx, arr);
      } catch (nativeErr) {
        // Fallback: if this was an `.m4a` / `.mp4` / `.mov` that native WebKit rejected, try our ISOBMFF extractor!
        if (sniff.isIso && !sniff.isVideoPreferred) {
          const extracted = await extractAudioFromVideo(file);
          if (extracted.hasMoov && !extracted.hasAudioTrack) {
            throw new Error('该视频不含声音轨道（可能是静音录屏），请导入带声音的视频或 MP3 / M4A 音频');
          }
          for (const cand of extracted.candidates) {
            try {
              return await decodeArrayBufferWithWebAudio(ctx, cand.buffer);
            } catch {
              // continue trying remaining candidates
            }
          }
        }
        throw nativeErr;
      }
    }

    throw new Error('未在视频中检测到可解码音轨，请确认视频包含声音或另存为 MP3 / M4A / MP4');
  } finally {
    void ctx.close().catch(() => {});
  }
}

/** Encode an AudioBuffer into a standard 16-bit PCM WAV Blob (for pitch-preserving <audio> slow-down).
 * Caps duration at 180s and gently downsamples long >60s 48kHz stereo buffers to 24kHz to stay mobile-RAM safe. */
export function encodeAudioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const srcRate = buffer.sampleRate;
  const maxSrcLen = Math.min(buffer.length, Math.floor(180 * srcRate));
  const stride = maxSrcLen / srcRate > 60 && srcRate >= 40000 ? 2 : 1;
  const sampleRate = Math.round(srcRate / stride);
  const length = Math.floor(maxSrcLen / stride);
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const outBuf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(outBuf);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const srcIdx = i * stride;
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][srcIdx]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([outBuf], { type: 'audio/wav' });
}

/** Build normalized waveform peak bins for canvas visualization */
export function buildWaveformPeaks(samples: Float32Array, bins = 240): Float32Array {
  const peaks = new Float32Array(bins);
  if (samples.length === 0) return peaks;
  const step = Math.max(1, Math.floor(samples.length / bins));
  let globalMax = 0.001;
  for (let b = 0; b < bins; b++) {
    const start = b * step;
    const end = Math.min(samples.length, start + step);
    let maxAbs = 0;
    for (let i = start; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > maxAbs) maxAbs = v;
    }
    peaks[b] = maxAbs;
    if (maxAbs > globalMax) globalMax = maxAbs;
  }
  for (let b = 0; b < bins; b++) peaks[b] /= globalMax;
  return peaks;
}

/** Estimate BPM & beat-grid phase offset via onset energy flux autocorrelation */
export function estimateBpmFromMono(
  samples: Float32Array,
  sr: number
): { bpm: number; offsetSec: number } {
  const hopSec = 0.01; // 100 Hz onset envelope
  const hop = Math.max(64, Math.floor(sr * hopSec));
  const win = hop * 2;
  const numFrames = Math.max(0, Math.floor((samples.length - win) / hop));
  if (numFrames < 120) {
    return { bpm: 92, offsetSec: 0 };
  }

  const rms = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    const base = f * hop;
    let sumSq = 0;
    for (let i = 0; i < win; i++) {
      const v = samples[base + i];
      sumSq += v * v;
    }
    rms[f] = Math.sqrt(sumSq / win);
  }

  // Positive first-difference onset strength envelope
  const odf = new Float32Array(numFrames);
  let meanOdf = 0;
  for (let f = 1; f < numFrames; f++) {
    const diff = rms[f] - rms[f - 1];
    odf[f] = diff > 0 ? diff : 0;
    meanOdf += odf[f];
  }
  meanOdf /= numFrames;
  for (let f = 0; f < numFrames; f++) {
    odf[f] = Math.max(0, odf[f] - meanOdf * 0.5);
  }

  // Autocorrelation across 62..172 BPM
  const minLag = Math.floor(60 / (172 * hopSec)); // ~34
  const maxLag = Math.min(Math.floor(numFrames * 0.45), Math.ceil(60 / (62 * hopSec))); // ~97
  let bestLag = 65; // ~92 BPM default
  let bestScore = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let ac = 0;
    const limit = numFrames - lag;
    for (let i = 0; i < limit; i++) {
      ac += odf[i] * odf[i + lag];
    }
    ac /= Math.max(1, limit);
    const candBpm = 60 / (lag * hopSec);
    // Gentle Gaussian tempo prior centered around guitar-common 96 BPM so half/double-time settles naturally
    const prior = Math.exp(-0.5 * Math.pow((Math.log2(candBpm / 96)) / 0.55, 2));
    const score = ac * (0.65 + 0.35 * prior);
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  // Refine BPM
  let bpm = Math.round(60 / (bestLag * hopSec));
  if (bpm < 64) bpm *= 2;
  if (bpm > 168) bpm = Math.round(bpm / 2);
  bpm = Math.max(58, Math.min(176, bpm));

  // Estimate beat-0 phase offset within 1 beat period
  const beatFrames = Math.max(20, Math.round((60 / bpm) / hopSec));
  let bestPhase = 0;
  let bestPhaseEnergy = -1;
  for (let ph = 0; ph < beatFrames; ph++) {
    let e = 0;
    for (let f = ph; f < numFrames; f += beatFrames) {
      e += odf[f];
      if (f + 1 < numFrames) e += odf[f + 1] * 0.6;
      if (f > 0) e += odf[f - 1] * 0.6;
    }
    if (e > bestPhaseEnergy) {
      bestPhaseEnergy = e;
      bestPhase = ph;
    }
  }

  return { bpm, offsetSec: bestPhase * hopSec };
}

/**
 * Exact 37-semitone multi-octave Goertzel Chromagram (E2 MIDI 40 -> E5 MIDI 76)
 * Evaluates true logarithmic pitch bins with zero linear-FFT bass smearing!
 */
function computeChromaGoertzel(
  samples: Float32Array,
  startIdx: number,
  frameLen: number,
  sr: number
): { chroma: number[]; bassPc: number; energy: number } {
  const chroma = new Array<number>(12).fill(0);
  const bassBins = new Array<number>(12).fill(0);
  const actualLen = Math.min(frameLen, samples.length - startIdx);
  if (actualLen < 256) return { chroma, bassPc: 0, energy: 0 };

  // Build Hann-windowed slice once
  const winBuf = new Float32Array(actualLen);
  let sumSq = 0;
  const twoPiOverN = (2 * Math.PI) / (actualLen - 1);
  for (let i = 0; i < actualLen; i++) {
    const w = 0.5 * (1 - Math.cos(twoPiOverN * i));
    const v = samples[startIdx + i] * w;
    winBuf[i] = v;
    sumSq += v * v;
  }
  const energy = Math.sqrt(sumSq / actualLen);
  if (energy < 0.004) return { chroma, bassPc: 0, energy };

  // Goertzel across MIDI 40 (E2 = 82.4 Hz) to MIDI 76 (E5 = 659.3 Hz)
  for (let midi = 40; midi <= 76; midi++) {
    const freq = midiToFreq(midi, 440);
    const omega = (2 * Math.PI * freq) / sr;
    const coeff = 2 * Math.cos(omega);
    let sPrev = 0;
    let sPrev2 = 0;
    for (let i = 0; i < actualLen; i++) {
      const s = winBuf[i] + coeff * sPrev - sPrev2;
      sPrev2 = sPrev;
      sPrev = s;
    }
    const power = Math.max(0, sPrev * sPrev + sPrev2 * sPrev2 - coeff * sPrev * sPrev2);
    const mag = Math.sqrt(power) / actualLen;
    const pc = midi % 12;
    // Slight weighting toward guitar mid-register (A2..B4)
    const regWeight = midi >= 45 && midi <= 71 ? 1.15 : 0.85;
    chroma[pc] += mag * regWeight;
    if (midi <= 57) {
      bassBins[pc] += mag * (midi <= 52 ? 1.35 : 1.0);
    }
  }

  let maxVal = 0.0001;
  for (let p = 0; p < 12; p++) {
    if (chroma[p] > maxVal) maxVal = chroma[p];
  }
  for (let p = 0; p < 12; p++) chroma[p] /= maxVal;

  let bassPc = 0;
  let maxBass = -1;
  for (let p = 0; p < 12; p++) {
    if (bassBins[p] > maxBass) {
      maxBass = bassBins[p];
      bassPc = p;
    }
  }

  return { chroma, bassPc, energy };
}

function matchChordFromChroma(
  chroma: number[],
  bassPc: number,
  prevChord: string | null
): { chord: string; confidence: number } {
  let chromaNorm = 0;
  for (let i = 0; i < 12; i++) chromaNorm += chroma[i] * chroma[i];
  chromaNorm = Math.sqrt(chromaNorm);
  if (chromaNorm < 0.01) {
    return { chord: prevChord ?? 'C', confidence: 0.2 };
  }

  let bestChord = 'C';
  let bestScore = -1;
  let secondScore = -1;

  for (let root = 0; root < 12; root++) {
    for (const tpl of CHORD_TEMPLATES) {
      let dot = 0;
      let tplNorm = 0;
      let missingPenalty = 0;
      for (let k = 0; k < tpl.ivs.length; k++) {
        const pc = (root + tpl.ivs[k]) % 12;
        const w = tpl.weights[k];
        dot += chroma[pc] * w;
        tplNorm += w * w;
        // Penalize missing essential chord tones (prevents C=[C,E,G] from mis-matching Gsus4=[G,C,D] when D is absent!)
        if (chroma[pc] < 0.14) {
          missingPenalty += k === 0 ? 0.18 : 0.12;
        }
      }
      let score = dot / (chromaNorm * Math.sqrt(tplNorm)) - tpl.penalty - missingPenalty;
      // Strong musical clue: downbeat bass note matches chord root
      if (root === bassPc) score += 0.22;
      else if (tpl.ivs.includes((bassPc - root + 12) % 12)) score += 0.04;

      const name = `${CHROMATIC_SHARP[root]}${tpl.suffix}`;
      if (prevChord && name === prevChord) score += 0.02;

      if (score > bestScore) {
        secondScore = bestScore;
        bestScore = score;
        bestChord = name;
      } else if (score > secondScore) {
        secondScore = score;
      }
    }
  }

  const margin = Math.max(0, bestScore - Math.max(0, secondScore));
  const confidence = Math.max(0.35, Math.min(0.99, bestScore * 0.72 + margin * 1.4));
  return { chord: bestChord, confidence };
}

/** Estimate musical key & beginner-friendly Capo fret from detected chord bars */
export function estimateKeyAndCapo(bars: TranscribeBar[]): {
  key: string;
  capo: number;
  playKey: string;
} {
  if (bars.length === 0) return { key: 'C', capo: 0, playKey: 'C' };

  const globalChroma = new Array<number>(12).fill(0);
  bars.forEach((b, idx) => {
    const w = idx === 0 || idx === bars.length - 1 ? 1.5 : 1.0;
    for (let p = 0; p < 12; p++) globalChroma[p] += (b.chroma[p] ?? 0) * w;
  });

  // Also check root occurrences
  const rootHits = new Array<number>(12).fill(0);
  let minorVotes = 0;
  bars.forEach((b, idx) => {
    const m = b.chord.match(/^([A-G]#?)(m(?!aj))?/);
    if (!m) return;
    const pc = CHROMATIC_SHARP.indexOf(m[1] as (typeof CHROMATIC_SHARP)[number]);
    if (pc >= 0) {
      rootHits[pc] += idx === 0 || idx === bars.length - 1 ? 2.2 : 1.0;
      if (m[2]) minorVotes += 1;
    }
  });

  let bestKey = 'C';
  let bestKeyPc = 0;
  let bestIsMinor = false;
  let bestScore = -1e9;

  for (let root = 0; root < 12; root++) {
    // Major candidate
    let majScore = 0;
    for (const iv of MAJOR_SCALE_PCS) {
      const pc = (root + iv) % 12;
      majScore += globalChroma[pc] + rootHits[pc] * 0.45;
    }
    majScore += rootHits[root] * 0.9;
    if (majScore > bestScore) {
      bestScore = majScore;
      bestKey = CHROMATIC_SHARP[root];
      bestKeyPc = root;
      bestIsMinor = false;
    }

    // Minor candidate
    let minScore = 0;
    for (const iv of MINOR_SCALE_PCS) {
      const pc = (root + iv) % 12;
      minScore += globalChroma[pc] + rootHits[pc] * 0.45;
    }
    minScore += rootHits[root] * (minorVotes >= bars.length * 0.4 ? 1.15 : 0.65);
    if (minScore > bestScore) {
      bestScore = minScore;
      bestKey = `${CHROMATIC_SHARP[root]}m`;
      bestKeyPc = root;
      bestIsMinor = true;
    }
  }

  // Recommend an easy Capo (0..7) mapping into open C / G / D / Am / Em
  let bestCapo = 0;
  let bestPlayKey = bestKey;
  let bestCapoPenalty = 999;

  for (const fk of GUITAR_FRIENDLY_KEYS) {
    if (fk.isMinor !== bestIsMinor) continue;
    const capo = (bestKeyPc - fk.rootPc + 12) % 12;
    if (capo > 7) continue;
    const pen = capo === 0 ? 0 : capo <= 4 ? capo * 0.65 : capo * 1.15;
    if (pen < bestCapoPenalty) {
      bestCapoPenalty = pen;
      bestCapo = capo;
      bestPlayKey = fk.key;
    }
  }

  return { key: bestKey, capo: bestCapo, playKey: bestPlayKey };
}

/** Fold any pitch into playable guitar range (E2 MIDI 40 .. G5 MIDI 79) */
function foldToGuitarRange(midi: number): number {
  let m = Math.round(midi);
  while (m < 40) m += 12;
  while (m > 79) m -= 12;
  return m;
}

/** Enumerate all playable (stringIdx, fret) positions for a MIDI pitch */
function getGuitarPositionsForMidi(midi: number, maxFret = 15): { s: number; f: number }[] {
  const m = foldToGuitarRange(midi);
  const res: { s: number; f: number }[] = [];
  for (let s = 0; s < 6; s++) {
    const f = m - OPEN_STRING_MIDI[s];
    if (f >= 0 && f <= maxFret) {
      res.push({ s, f });
    }
  }
  return res.length > 0 ? res : [{ s: 3, f: 0 }];
}

/** Dynamic-programming Viterbi optimal guitar fingering solver minimizing fret-hand jumps */
export function optimizeGuitarFingering(
  midiSeq: number[],
  pref: FretPositionPref = 'open'
): { s: number; f: number; finger: number }[] {
  if (midiSeq.length === 0) return [];

  const targetCenter = pref === 'open' ? 2.0 : pref === 'mid' ? 6.5 : 9.5;
  const openBonus = pref === 'open' ? -1.4 : pref === 'mid' ? 0.6 : 1.8;

  const layers = midiSeq.map((m) => getGuitarPositionsForMidi(m, 15));
  const dp: number[][] = [];
  const back: number[][] = [];

  for (let i = 0; i < layers.length; i++) {
    const cur = layers[i];
    const costs = new Array<number>(cur.length).fill(1e9);
    const prevIdx = new Array<number>(cur.length).fill(0);

    for (let j = 0; j < cur.length; j++) {
      const p = cur[j];
      const posCost =
        p.f === 0
          ? openBonus
          : Math.abs(p.f - targetCenter) * 0.72 + (p.f > 12 ? (p.f - 12) * 1.1 : 0);

      if (i === 0) {
        costs[j] = posCost;
      } else {
        const prevLayer = layers[i - 1];
        for (let k = 0; k < prevLayer.length; k++) {
          const prev = prevLayer[k];
          const fretJump = p.f === 0 || prev.f === 0 ? 0.45 : Math.abs(p.f - prev.f);
          const strJump = Math.abs(p.s - prev.s);
          const transCost = fretJump * 1.15 + strJump * 0.38;
          const total = dp[i - 1][k] + posCost + transCost;
          if (total < costs[j]) {
            costs[j] = total;
            prevIdx[j] = k;
          }
        }
      }
    }
    dp.push(costs);
    back.push(prevIdx);
  }

  const chosen: { s: number; f: number; finger: number }[] = new Array(layers.length);
  let bestLast = 0;
  for (let j = 1; j < dp[layers.length - 1].length; j++) {
    if (dp[layers.length - 1][j] < dp[layers.length - 1][bestLast]) bestLast = j;
  }

  let curIdx = bestLast;
  for (let i = layers.length - 1; i >= 0; i--) {
    const pos = layers[i][curIdx];
    const baseFret = pref === 'open' ? 1 : pref === 'mid' ? 5 : 8;
    const finger =
      pos.f === 0
        ? 0
        : Math.max(1, Math.min(4, pos.f - baseFret + 1 <= 0 ? Math.min(4, pos.f) : pos.f - baseFret + 1));
    chosen[i] = { s: pos.s, f: pos.f, finger };
    curIdx = back[i][curIdx];
  }

  return chosen;
}

/** Extract monophonic melody/lead notes via frame-wise YIN + median smoothing + beat quantization */
function extractMelodyTab(
  samples: Float32Array,
  sr: number,
  bpm: number,
  offsetSec: number,
  timeSig: '4/4' | '3/4',
  positionPref: FretPositionPref
): { notes: TranscribedNote[]; tabEvents: TabNoteEvent[] } {
  const hopSec = 0.025; // 40 fps pitch frames
  const hop = Math.max(256, Math.floor(sr * hopSec));
  const win = Math.min(2048, Math.max(1024, Math.floor(sr * 0.085)));
  const maxSamples = Math.min(samples.length, Math.floor(sr * 60)); // keep TAB clean up to 60s
  const numFrames = Math.max(0, Math.floor((maxSamples - win) / hop));
  if (numFrames < 6) return { notes: [], tabEvents: [] };

  const frameMidis = new Int16Array(numFrames).fill(-1);
  const frameRms = new Float32Array(numFrames);
  const frameClarity = new Float32Array(numFrames);
  const slice = new Float32Array(win);

  for (let f = 0; f < numFrames; f++) {
    const base = f * hop;
    let sumSq = 0;
    for (let i = 0; i < win; i++) {
      const v = samples[base + i];
      slice[i] = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / win);
    frameRms[f] = rms;
    if (rms < 0.014) continue;
    const reading = detectPitchYIN(slice, sr, 440, 78, 920, rms);
    if (reading && reading.clarity >= 0.68) {
      frameMidis[f] = foldToGuitarRange(reading.midi);
      frameClarity[f] = reading.clarity;
    }
  }

  // 3-frame median pitch smoothing to wipe isolated octave spikes
  const smoothed = new Int16Array(numFrames).fill(-1);
  for (let f = 1; f < numFrames - 1; f++) {
    const a = frameMidis[f - 1];
    const b = frameMidis[f];
    const c = frameMidis[f + 1];
    const valid = [a, b, c].filter((v) => v >= 0).sort((x, y) => x - y);
    if (valid.length >= 2) {
      smoothed[f] = valid[Math.floor(valid.length / 2)];
    }
  }

  // Segment into discrete notes (detect pitch change OR clear attack jump)
  interface RawSeg {
    startFrame: number;
    endFrame: number;
    midi: number;
    clarity: number;
  }
  const segs: RawSeg[] = [];
  let curStart = -1;
  let curMidi = -1;
  let claritySum = 0;
  let clarityCnt = 0;

  const flush = (endF: number) => {
    if (curStart >= 0 && curMidi >= 0 && endF - curStart >= 3) {
      segs.push({
        startFrame: curStart,
        endFrame: endF,
        midi: curMidi,
        clarity: clarityCnt > 0 ? claritySum / clarityCnt : 0.8,
      });
    }
    curStart = -1;
    curMidi = -1;
    claritySum = 0;
    clarityCnt = 0;
  };

  for (let f = 0; f < numFrames; f++) {
    const m = smoothed[f];
    const isReattack = f > 1 && frameRms[f] > frameRms[f - 1] * 1.55 && frameRms[f] > 0.03;
    if (m < 0) {
      flush(f);
      continue;
    }
    if (curMidi < 0) {
      curStart = f;
      curMidi = m;
      claritySum = frameClarity[f];
      clarityCnt = 1;
    } else if (m !== curMidi || (isReattack && f - curStart >= 4)) {
      flush(f);
      curStart = f;
      curMidi = m;
      claritySum = frameClarity[f];
      clarityCnt = 1;
    } else {
      claritySum += frameClarity[f];
      clarityCnt += 1;
    }
  }
  flush(numFrames);

  const limitedSegs = segs.slice(0, 96);
  if (limitedSegs.length === 0) return { notes: [], tabEvents: [] };

  const fingerings = optimizeGuitarFingering(
    limitedSegs.map((s) => s.midi),
    positionPref
  );

  const beatSec = 60 / bpm;
  const beatsPerBar = timeSig === '3/4' ? 3 : 4;

  const notes: TranscribedNote[] = limitedSegs.map((seg, i) => {
    const startSec = seg.startFrame * hopSec;
    const durationSec = Math.max(0.08, (seg.endFrame - seg.startFrame) * hopSec);
    const relBeats = Math.max(0, (startSec - offsetSec) / beatSec);
    const bar = Math.floor(relBeats / beatsPerBar) + 1;
    const beat = Math.round(((relBeats % beatsPerBar) + 1) * 2) / 2;
    const fg = fingerings[i];
    return {
      id: `tn-${i + 1}`,
      startSec,
      durationSec,
      midi: seg.midi,
      stringIdx: fg.s,
      fret: fg.f,
      finger: fg.finger,
      clarity: seg.clarity,
      bar,
      beat,
    };
  });

  // Quantize to clean playable TabNoteEvent[] (0.5 / 1 / 1.5 / 2 beats) for ScrollingTabJianpu
  // Derive barNumber strictly from the cumulative quantized beat cursor so measure numbers match barlines 1:1!
  let beatCursor = 0;
  const tabEvents: TabNoteEvent[] = notes.map((n, i) => {
    const nextStart = i + 1 < notes.length ? notes[i + 1].startSec : n.startSec + n.durationSec;
    const ioiBeats = Math.max(0.4, (nextStart - n.startSec) / beatSec);
    const quantBeats =
      ioiBeats < 0.72 ? 0.5 : ioiBeats < 1.35 ? 1 : ioiBeats < 1.8 ? 1.5 : ioiBeats < 3.0 ? 2 : 4;
    const barNo = Math.floor((beatCursor + 0.001) / beatsPerBar) + 1;
    beatCursor += quantBeats;
    const pcName = CHROMATIC_SHARP[((n.midi % 12) + 12) % 12];
    return {
      barNumber: barNo,
      measureIndex: Math.max(0, barNo - 1),
      beats: quantBeats,
      notes: [{ s: n.stringIdx, f: n.fret, finger: n.finger > 0 ? n.finger : undefined }],
      label: pcName,
    };
  });

  return { notes, tabEvents };
}

/** Main Audio-to-Chord + Melody TAB Transcription Entrypoint */
export function analyzeGuitarAudioBuffer(
  buffer: AudioBuffer,
  options: TranscribeOptions = {}
): TranscriptionResult {
  const maxAnalyzeSec = options.maxAnalyzeSec ?? 120;
  const rawMono = mixToMono(buffer, maxAnalyzeSec);
  const { data: mono, sr } = downsampleMono(rawMono, buffer.sampleRate, 22050);
  const durationSec = mono.length / sr;
  const timeSig = options.timeSig ?? '4/4';
  const positionPref = options.positionPref ?? 'open';
  const waveformPeaks = buildWaveformPeaks(mono, 240);

  const tempoEst = estimateBpmFromMono(mono, sr);
  const bpm = options.overrideBpm
    ? Math.max(48, Math.min(180, Math.round(options.overrideBpm)))
    : tempoEst.bpm;
  const offsetSec = tempoEst.offsetSec;

  // Bar-by-bar polyphonic Chromagram chord recognition
  const beatsPerBar = timeSig === '3/4' ? 3 : 4;
  const barSec = (60 / bpm) * beatsPerBar;
  const totalBars = Math.max(1, Math.min(64, Math.ceil(Math.max(0.5, durationSec - offsetSec) / barSec)));

  const rawBars: (TranscribeBar & { avgEnergy: number })[] = [];
  let prevChord: string | null = null;
  let peakBarEnergy = 0.001;

  for (let b = 0; b < totalBars; b++) {
    const startSec = Math.max(0, offsetSec + b * barSec);
    const endSec = Math.min(durationSec, startSec + barSec);
    // Drop short trailing reverb/decay tails (<55% of a bar after Bar 1)
    if (b > 0 && endSec - startSec < barSec * 0.55) break;

    // Sample 5 evenly spaced frames across the full bar so arpeggio 3rds & 5ths are all captured,
    // while giving Beat 1 (downbeat) 3.2x bass-root weight!
    const avgChroma = new Array<number>(12).fill(0);
    const bassVotes = new Array<number>(12).fill(0);
    const frameLen = Math.min(8192, Math.max(2048, Math.floor(sr * 0.34)));
    const subFracs = [0.04, 0.24, 0.44, 0.64, 0.82];
    const bassWeights = [3.2, 1.0, 0.8, 0.6, 0.5];
    let activeSubs = 0;
    let energySum = 0;
    for (let sIdx = 0; sIdx < subFracs.length; sIdx++) {
      const ss = startSec + (endSec - startSec) * subFracs[sIdx];
      const idx = Math.min(Math.max(0, Math.floor(ss * sr)), Math.max(0, mono.length - frameLen));
      const res = computeChromaGoertzel(mono, idx, frameLen, sr);
      energySum += res.energy;
      if (res.energy > 0.004) {
        activeSubs += 1;
        for (let p = 0; p < 12; p++) avgChroma[p] += res.chroma[p];
        bassVotes[res.bassPc] += bassWeights[sIdx] * (0.5 + res.energy * 6);
      }
    }
    const avgEnergy = energySum / subFracs.length;
    if (avgEnergy > peakBarEnergy) peakBarEnergy = avgEnergy;

    if (activeSubs > 0) {
      for (let p = 0; p < 12; p++) avgChroma[p] /= activeSubs;
    }

    let bassPc = 0;
    for (let p = 1; p < 12; p++) {
      if (bassVotes[p] > bassVotes[bassPc]) bassPc = p;
    }

    const matched = matchChordFromChroma(avgChroma, bassPc, prevChord);
    prevChord = matched.chord;

    rawBars.push({
      bar: b + 1,
      startSec,
      endSec,
      chord: matched.chord,
      confidence: matched.confidence,
      bassNote: CHROMATIC_SHARP[bassPc],
      chroma: avgChroma,
      avgEnergy,
    });
  }

  // Trim quiet trailing sustain-only bars (<16% of peak bar energy)
  while (rawBars.length > 1 && rawBars[rawBars.length - 1].avgEnergy < peakBarEnergy * 0.16) {
    rawBars.pop();
  }

  const bars: TranscribeBar[] = rawBars.map(({ avgEnergy: _e, ...rest }) => rest);

  const keyInfo = estimateKeyAndCapo(bars);
  const { notes, tabEvents } = extractMelodyTab(mono, sr, bpm, offsetSec, timeSig, positionPref);

  return {
    durationSec,
    bpm,
    offsetSec,
    timeSig,
    estimatedKey: keyInfo.key,
    suggestedCapo: keyInfo.capo,
    suggestedPlayKey: keyInfo.playKey,
    bars,
    notes,
    tabEvents,
    waveformPeaks,
    sampleRate: sr,
  };
}

/**
 * Pure Karplus-Strong offline guitar audio buffer synthesizer for 1-tap demo transcription!
 * Runs in ~35ms with ZERO audio files required, producing real plucked acoustic/electric PCM
 * that exercises the full Goertzel Chroma + YIN Melody DSP pipeline end-to-end.
 */
export function synthesizeDemoGuitarBuffer(preset: TranscribeDemoId): {
  buffer: AudioBuffer;
  titleZh: string;
  titleEn: string;
  artist: string;
  hintBpm: number;
} {
  const sr = 22050;
  let bpm = 86;
  let titleZh = '示例 · 卡农前奏分解';
  let titleEn = 'Demo · Canon Arpeggio';
  let artist = '内置实录试扒';

  interface SynthEvent {
    startBeat: number;
    durBeats: number;
    midis: number[];
    vel: number;
  }

  const events: SynthEvent[] = [];

  if (preset === 'canon-arp') {
    bpm = 84;
    titleZh = '卡农 · C大调分解试扒';
    titleEn = 'Canon in C · Arpeggio Demo';
    // 4 bars: C -> G -> Am -> Em -> F -> C -> F -> G (half-bar or 1-bar arpeggio)
    const prog: { midis: number[] }[] = [
      { midis: [48, 52, 55, 60, 64] }, // C
      { midis: [43, 47, 50, 55, 59] }, // G (with 2nd-string open B major 3rd)
      { midis: [45, 52, 57, 60, 64] }, // Am
      { midis: [40, 47, 52, 55, 59] }, // Em
      { midis: [41, 48, 53, 57, 60] }, // F
      { midis: [48, 52, 55, 60, 64] }, // C
      { midis: [41, 48, 53, 57, 60] }, // F
      { midis: [43, 47, 50, 55, 59] }, // G
    ];
    prog.forEach((p, barIdx) => {
      const b0 = barIdx * 4;
      const pattern = [0, 2, 3, 2, 4, 2, 3, 2];
      pattern.forEach((idx, step) => {
        events.push({
          startBeat: b0 + step * 0.5,
          durBeats: step === 0 ? 3.6 : 1.4,
          midis: [p.midis[idx]],
          vel: step === 0 ? 0.92 : 0.72,
        });
      });
    });
  } else if (preset === 'pop-1645') {
    bpm = 96;
    titleZh = '晴天风格 · 1645 弹唱扫弦';
    titleEn = 'Pop 1-6-4-5 · Strumming Demo';
    const prog = [
      [48, 52, 55, 60, 64], // C
      [45, 52, 57, 60, 64], // Am
      [41, 48, 53, 57, 60], // F
      [43, 47, 50, 55, 59], // G
      [48, 52, 55, 60, 64], // C
      [45, 52, 57, 60, 64], // Am
      [41, 48, 53, 57, 60], // F
      [43, 47, 50, 55, 59], // G
    ];
    prog.forEach((chord, barIdx) => {
      const b0 = barIdx * 4;
      [0, 1, 2, 2.5, 3.5].forEach((offset, k) => {
        events.push({
          startBeat: b0 + offset,
          durBeats: 1.5,
          midis: chord,
          vel: k === 0 || k === 2 ? 0.85 : 0.58,
        });
      });
    });
  } else {
    bpm = 92;
    titleZh = 'Am 五声音阶 · Solo 旋律试扒';
    titleEn = 'A Minor Pentatonic · Solo Demo';
    // Clean single-note melodic phrase over Am -> G -> F -> E
    const phrase: [number, number][] = [
      [57, 1], [60, 1], [62, 1], [64, 1],
      [67, 1.5], [64, 0.5], [62, 1], [60, 1],
      [62, 1], [64, 1], [67, 1], [69, 1],
      [67, 1], [64, 1], [62, 1], [57, 1],
    ];
    let beatCursor = 0;
    phrase.forEach(([m, dur]) => {
      events.push({ startBeat: beatCursor, durBeats: dur, midis: [m], vel: 0.92 });
      beatCursor += dur;
    });
  }

  const beatSec = 60 / bpm;
  const totalBeats = events.reduce((mx, e) => Math.max(mx, e.startBeat + e.durBeats), 16) + 1.5;
  const totalSamples = Math.ceil(totalBeats * beatSec * sr);
  const out = new Float32Array(totalSamples);

  // Deterministic pseudo-random seed for crisp Karplus-Strong pluck excitation
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (const ev of events) {
    ev.midis.forEach((midi, strIdx) => {
      const freq = midiToFreq(midi, 440);
      const period = Math.max(12, Math.round(sr / freq));
      const startSample = Math.floor((ev.startBeat * beatSec + strIdx * 0.012) * sr);
      const lenSamples = Math.min(totalSamples - startSample, Math.floor((ev.durBeats * beatSec + 0.35) * sr));
      if (lenSamples <= period || startSample >= totalSamples) return;

      const ring = new Float32Array(period);
      for (let i = 0; i < period; i++) {
        ring[i] = (rand() * 0.65 + Math.sin((2 * Math.PI * i) / period) * 0.35) * ev.vel * 0.36;
      }

      let ptr = 0;
      const decay = 0.9962;
      for (let n = 0; n < lenSamples; n++) {
        const nextPtr = (ptr + 1) % period;
        const sample = ring[ptr];
        const env = n < 64 ? n / 64 : 1;
        out[startSample + n] += sample * env;
        ring[ptr] = 0.5 * (ring[ptr] + ring[nextPtr]) * decay;
        ptr = nextPtr;
      }
    });
  }

  // Soft-clip & normalize peak to 0.88
  let peak = 0.001;
  for (let i = 0; i < totalSamples; i++) {
    const v = Math.abs(out[i]);
    if (v > peak) peak = v;
  }
  const norm = 0.88 / peak;
  for (let i = 0; i < totalSamples; i++) {
    out[i] = Math.tanh(out[i] * norm);
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const tmpCtx = new AudioCtx();
  const buf = tmpCtx.createBuffer(1, totalSamples, sr);
  buf.copyToChannel(out, 0);
  void tmpCtx.close().catch(() => {});

  return { buffer: buf, titleZh, titleEn, artist, hintBpm: bpm };
}

/** Export transcribed guitar melody + chords into standard 6-line ASCII TAB (.txt) */
export function exportTabToAscii(
  title: string,
  bpm: number,
  key: string,
  capo: number,
  events: TabNoteEvent[],
  bars: TranscribeBar[]
): string {
  const lines: string[] = [
    `# ${title || '指板光 AI 扒谱'}`,
    `Key: ${key}   Capo: ${capo}   BPM: ${bpm}`,
    `Chords: ${bars.map((b) => `[${b.bar}] ${b.chord}`).join(' | ')}`,
    '',
  ];

  if (events.length === 0) return lines.join('\n');

  const strNames = ['e', 'B', 'G', 'D', 'A', 'E']; // top 1e (s=5) -> bottom 6E (s=0)
  const chunkSize = 16;

  for (let start = 0; start < events.length; start += chunkSize) {
    const slice = events.slice(start, start + chunkSize);
    const rows = strNames.map((n) => `${n}|-`);
    let lastBar = slice[0]?.barNumber ?? 1;

    slice.forEach((ev, idx) => {
      const curBar = ev.barNumber ?? lastBar;
      if (idx > 0 && curBar !== lastBar) {
        for (let r = 0; r < 6; r++) rows[r] += '|';
        lastBar = curBar;
      }
      const map = new Map<number, string>();
      if (!ev.rest) {
        ev.notes.forEach((n) => map.set(n.s, String(n.f)));
      }
      const width = Math.max(2, ...Array.from(map.values()).map((v) => v.length + 1));
      for (let r = 0; r < 6; r++) {
        const sIdx = 5 - r;
        const val = map.get(sIdx);
        rows[r] += val ? val.padEnd(width, '-') : '-'.repeat(width);
      }
    });

    for (let r = 0; r < 6; r++) rows[r] += '|';
    lines.push(...rows, '');
  }

  return lines.join('\n');
}

/** Export chord progression to standard ChordPro (.cho) format */
export function exportChordsToChordPro(
  title: string,
  artist: string,
  key: string,
  bpm: number,
  capo: number,
  bars: TranscribeBar[]
): string {
  const header = [
    `{title: ${title || '指板光扒谱作品'}}`,
    `{artist: ${artist || '自扒曲谱'}}`,
    `{key: ${key}}`,
    `{tempo: ${bpm}}`,
    capo > 0 ? `{capo: ${capo}}` : null,
    '',
  ].filter((x): x is string => x !== null);

  const body: string[] = [];
  for (let i = 0; i < bars.length; i += 4) {
    const slice = bars.slice(i, i + 4);
    body.push(slice.map((b) => `[${b.chord}] 第${b.bar}小节`).join('   '));
  }

  return [...header, ...body].join('\n');
}
