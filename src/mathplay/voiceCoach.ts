/**
 * Friendly zh-CN step-by-step voice coach for MathPlay.
 * Safely cancels previous utterances so voice prompts never overlap.
 */
class MathVoiceCoach {
  private enabled = true;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('mathplay_voice_on');
        this.enabled = saved !== '0';
      } catch {
        this.enabled = true;
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      window.localStorage.setItem('mathplay_voice_on', this.enabled ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!this.enabled) this.stop();
    return this.enabled;
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
  }

  public speak(text: string, force = false): void {
    if (!text || (!this.enabled && !force)) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text
        .replace(/[👆👉👀🎲✏️🔊⚠️✅🎉✨🔥🏆💡✂️🍕⚖️🧱🍫⚙️🐾🚄📦🍉]/g, '')
        .replace(/×/g, '乘以')
        .replace(/÷/g, '除以')
        .replace(/−/g, '减')
        .replace(/π/g, '派')
        .replace(/²/g, '的平方')
        .replace(/≠/g, '不等于');
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'zh-CN';
      u.rate = 1.02;
      const vs = window.speechSynthesis.getVoices();
      const zh =
        vs.find((v) => /zh[-_]?CN/i.test(v.lang) && /Xiaoxiao|Tingting|Yunxi|Meijia|Natural|Google/i.test(v.name)) ||
        vs.find((v) => /zh/i.test(v.lang));
      if (zh) u.voice = zh;
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  }
}

export const mathVoice = new MathVoiceCoach();
