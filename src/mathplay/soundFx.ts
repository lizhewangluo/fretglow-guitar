/**
 * Pure Web Audio API tactile game SFX synthesizer for MathPlay.
 * Zero MP3 asset loading, 0ms latency on iPhone Safari / WeChat / Desktop Chrome.
 */
class MathSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem('mathplay_muted') === '1';
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem('mathplay_muted', this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.16,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Soft wooden bubble pop when grabbing or tapping a manipulative */
  public playPop(pitchOffset = 0) {
    this.tone(420 + pitchOffset * 35, 0.09, 'sine', 0.14, 0, 620 + pitchOffset * 35);
  }

  /** Satisfying magnetic "ka-da!" snap when pieces combine or lock in place */
  public playSnap() {
    this.tone(520, 0.06, 'triangle', 0.18, 0, 880);
    this.tone(1046.5, 0.12, 'sine', 0.14, 0.045);
  }

  /** Crisp scissor / knife slice "shing!" */
  public playSlice() {
    this.tone(1200, 0.07, 'sawtooth', 0.07, 0, 2400);
    this.tone(760, 0.09, 'triangle', 0.11, 0.025, 420);
  }

  /** Gentle mechanical scale tilt clunk / warning */
  public playWarn() {
    this.tone(240, 0.15, 'triangle', 0.16, 0, 170);
    this.tone(190, 0.16, 'triangle', 0.12, 0.11, 145);
  }

  /** Bright chime when balance stabilizes or sub-step succeeds */
  public playChime() {
    this.tone(659.25, 0.14, 'sine', 0.14, 0);
    this.tone(987.77, 0.22, 'sine', 0.15, 0.07);
  }

  /** Level cleared ascending pentatonic celebration fanfare */
  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, idx === notes.length - 1 ? 0.36 : 0.14, 'triangle', 0.17, idx * 0.075);
    });
  }
}

export const mathSfx = new MathSoundEngine();
