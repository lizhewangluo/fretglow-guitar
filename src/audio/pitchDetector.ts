/**
 * Real-Time YIN Microphone Pitch & Clarity Detector
 * Powers Tuner, 10-Second Green String Checkup (EP.12), and Adaptive Song Practice.
 */

import { freqToMidi, midiToFreq } from './guitarSynth';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export interface PitchReading {
  frequency: number;
  midi: number;
  noteName: string;
  octave: number;
  cents: number; // -50..+50
  clarity: number; // 0..1 (1 = crystal clear harmonic)
  rms: number; // signal energy
  timestamp: number;
}

let scratchDiff = new Float32Array(2048);
let scratchCmndf = new Float32Array(2048);

export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  a4 = 440,
  minFreq = 65,
  maxFreq = 1100,
  precomputedRms?: number
): PitchReading | null {
  const size = buffer.length;
  let rms = precomputedRms;
  if (rms === undefined) {
    let sumSq = 0;
    for (let i = 0; i < size; i++) {
      sumSq += buffer[i] * buffer[i];
    }
    rms = Math.sqrt(sumSq / size);
  }
  if (rms < 0.008) return null;

  const half = Math.floor(size / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(half - 1, Math.floor(sampleRate / minFreq));
  if (maxTau <= minTau) return null;

  if (scratchDiff.length <= maxTau) {
    scratchDiff = new Float32Array(maxTau + 1);
    scratchCmndf = new Float32Array(maxTau + 1);
  }
  const diff = scratchDiff;
  const cmndf = scratchCmndf;

  // Step 1: Difference function over [minTau..maxTau]
  for (let tau = minTau; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const d = buffer[i] - buffer[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  // Step 2: Cumulative mean normalized difference function (CMNDF) normalized over actual evaluated count
  let runningSum = 0;
  for (let tau = minTau; tau <= maxTau; tau++) {
    runningSum += diff[tau];
    const count = tau - minTau + 1;
    cmndf[tau] = runningSum > 0 ? (diff[tau] * count) / runningSum : 1;
  }

  const threshold = 0.16;
  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 <= maxTau && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let minVal = 1;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.32 || bestTau === -1) return null;
  }

  // Parabolic interpolation around bestTau
  let refinedTau = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-6) {
      refinedTau = bestTau + (s2 - s0) / denom;
    }
  }

  const frequency = sampleRate / refinedTau;
  if (!Number.isFinite(frequency) || frequency < minFreq || frequency > maxFreq) return null;

  const exactMidi = freqToMidi(frequency, a4);
  const roundedMidi = Math.round(exactMidi);
  const targetFreq = midiToFreq(roundedMidi, a4);
  const cents = Math.round(1200 * Math.log2(frequency / targetFreq));
  const noteName = NOTE_NAMES[((roundedMidi % 12) + 12) % 12];
  const octave = Math.floor(roundedMidi / 12) - 1;
  const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));

  return {
    frequency,
    midi: roundedMidi,
    noteName,
    octave,
    cents,
    clarity,
    rms,
    timestamp: performance.now(),
  };
}

export class MicPitchListener {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private buffer: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private running = false;
  private a4 = 440;

  public setA4(hz: number): void {
    this.a4 = hz;
  }

  public async start(
    onReading: (reading: PitchReading | null, rawRms: number) => void,
    a4 = 440
  ): Promise<void> {
    this.stop();
    this.a4 = a4;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前环境不支持麦克风权限');
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    // Create & unlock AudioContext before awaiting getUserMedia to preserve iOS Safari user-gesture stack
    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    source.connect(this.analyser);
    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.running = true;

    const tick = () => {
      if (!this.running || !this.analyser || !this.buffer || !this.ctx) return;
      this.analyser.getFloatTimeDomainData(this.buffer);
      let sumSq = 0;
      for (let i = 0; i < this.buffer.length; i++) sumSq += this.buffer[i] * this.buffer[i];
      const rms = Math.sqrt(sumSq / this.buffer.length);
      const reading = detectPitchYIN(this.buffer, this.ctx.sampleRate, this.a4, 65, 1100, rms);
      onReading(reading, rms);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.buffer = null;
  }

  public isRunning(): boolean {
    return this.running;
  }
}
