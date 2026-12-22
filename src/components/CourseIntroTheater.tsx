import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Volume2, VolumeX, Sparkles, X, Film } from 'lucide-react';
import { guitarSynth, type GuitarVoice } from '../audio/guitarSynth';

interface StageIntroScene {
  timeSec: number;
  lineZh: string;
  lineEn: string;
  moodTagZh: string;
}

interface StageIntroConfig {
  stageId: string;
  titleZh: string;
  titleEn: string;
  imageSrc: string;
  voice: GuitarVoice;
  durationSec: number;
  /** Playable Karplus-Strong guitar motif: [delaySec, stringIdx 0..5, fret] */
  motif: readonly (readonly [number, number, number])[];
  scenes: StageIntroScene[];
}

const STAGE_INTROS: Record<string, StageIntroConfig> = {
  'ac-stage-1': {
    stageId: 'ac-stage-1',
    titleZh: '第一套开篇 · 小音老师的 3 分钟启蒙课',
    titleEn: 'Set 1 Opening · 3-Min First Notes',
    imageSrc: '/teacher/intro-acoustic-1.webp',
    voice: 'acoustic',
    durationSec: 8,
    motif: [
      [0.2, 1, 3], [0.55, 2, 2], [0.9, 3, 0], [1.25, 4, 1], [1.6, 5, 0],
      [2.2, 5, 0], [2.6, 5, 0], [3.0, 5, 1], [3.4, 5, 3],
      [3.9, 5, 3], [4.3, 5, 1], [4.7, 5, 0], [5.1, 4, 3], [5.5, 4, 1],
      [6.2, 1, 3], [6.45, 2, 2], [6.7, 3, 0], [6.95, 4, 1], [7.2, 5, 0],
    ],
    scenes: [
      { timeSec: 0, lineZh: '嗨～欢迎来到指板光！我是你的吉他小老师小音！', lineEn: 'Hi! Welcome to FretGlow — I am XiaoYin!', moodTagZh: '元气开场' },
      { timeSec: 2.6, lineZh: '零基础不用怕，只记前三品 4 根手指色码就能弹响《欢乐颂》！', lineEn: 'Just 3 frets and 4 color-coded fingers unlock Ode to Joy!', moodTagZh: '零基础破冰' },
      { timeSec: 5.4, lineZh: '抱好你的木吉他，看下方我的实时左右手，我们现在开弹！', lineEn: 'Hold your guitar and follow my live hands below!', moodTagZh: '准备开练' },
    ],
  },
  'ac-stage-2': {
    stageId: 'ac-stage-2',
    titleZh: '第二套开篇 · 轻松拿下横按与拍弦律动',
    titleEn: 'Set 2 Opening · Effortless Barres & Percussion',
    imageSrc: '/teacher/intro-acoustic-2.webp',
    voice: 'acoustic',
    durationSec: 8,
    motif: [
      [0.2, 0, 1], [0.4, 2, 3], [0.6, 3, 2], [0.8, 4, 1], [1.0, 5, 1],
      [1.7, 1, 0], [1.95, 2, 2], [2.2, 3, 0], [2.45, 4, 1], [2.7, 5, 0],
      [3.5, 0, 3], [3.8, 3, 0], [4.1, 4, 0], [4.4, 5, 3],
      [5.2, 1, 3], [5.45, 3, 0], [5.7, 4, 1], [6.0, 5, 0], [6.6, 5, 3],
    ],
    scenes: [
      { timeSec: 0, lineZh: '进阶啦！这一套小音带你彻底攻克“大横按手疼”魔咒～', lineEn: 'Level up! Let us conquer barre chords without pain!', moodTagZh: '进阶突破' },
      { timeSec: 2.7, lineZh: '食指骨侧微旋 15° 紧贴品丝，4 套手型横移打通 7 个大调！', lineEn: 'Roll your index 15° close to the fret wire to unlock 7 keys!', moodTagZh: '省力秘诀' },
      { timeSec: 5.5, lineZh: '再把击勾弦、泛音和拍弦加上，弹唱立刻充满乐队味！', lineEn: 'Add hammer-ons, harmonics & slaps for real studio groove!', moodTagZh: '实战升级' },
    ],
  },
  'ac-stage-3': {
    stageId: 'ac-stage-3',
    titleZh: '第三套开篇 · 5 块 CAGED 拼图打通全指板',
    titleEn: 'Set 3 Opening · Unlock the Entire Neck with CAGED',
    imageSrc: '/teacher/intro-acoustic-2.webp',
    voice: 'acoustic',
    durationSec: 8,
    motif: [
      [0.2, 1, 3], [0.5, 2, 2], [0.8, 3, 0], [1.1, 4, 1],
      [1.8, 1, 3], [2.1, 2, 5], [2.4, 3, 5], [2.7, 4, 5],
      [3.5, 0, 8], [3.8, 2, 9], [4.1, 3, 9], [4.4, 4, 8],
      [5.3, 1, 3], [5.6, 3, 0], [5.9, 4, 3], [6.2, 5, 3],
    ],
    scenes: [
      { timeSec: 0, lineZh: '为什么高手能在 12 品到处弹同一首歌？秘密就是 CAGED！', lineEn: 'How do pros play anywhere on the neck? The CAGED system!', moodTagZh: '指板解密' },
      { timeSec: 2.8, lineZh: '把已经会按的 C-A-G-E-D 当作 5 块乐高，首尾咬合串满整根琴颈！', lineEn: 'Snap your 5 open shapes together across all 12 frets!', moodTagZh: '拼图思维' },
      { timeSec: 5.5, lineZh: '加一个 Sus2 或 Add9 延伸音，前奏瞬间变高级电影配乐～', lineEn: 'Drop in Sus2 & Add9 colors for instant cinematic warmth!', moodTagZh: '色彩进阶' },
    ],
  },
  'ac-stage-4': {
    stageId: 'ac-stage-4',
    titleZh: '第四套开篇 · 五声音阶与自由即兴毕业季',
    titleEn: 'Set 4 Opening · Pentatonic Improv & Soloing',
    imageSrc: '/teacher/intro-acoustic-1.webp',
    voice: 'acoustic',
    durationSec: 8,
    motif: [
      [0.2, 0, 5], [0.5, 0, 8], [0.8, 1, 5], [1.1, 1, 7],
      [1.4, 2, 5], [1.7, 2, 7], [2.0, 3, 5], [2.3, 3, 7],
      [2.6, 4, 5], [2.9, 4, 8], [3.2, 5, 5], [3.55, 5, 8],
      [4.2, 5, 8], [4.6, 5, 5], [5.0, 4, 8], [5.4, 4, 5], [5.85, 3, 7], [6.3, 3, 5],
    ],
    scenes: [
      { timeSec: 0, lineZh: '终于来到最终章！这一套我们摆脱看谱，开始自由即兴 SOLO！', lineEn: 'Welcome to the Finale — time to improvise freely!', moodTagZh: '终章启航' },
      { timeSec: 2.8, lineZh: '记住 5 颗魔法五声音阶与 1-3-5 和弦骨架，闭眼都能弹旋律！', lineEn: 'Lock in the 5 magic pentatonic notes & 1-3-5 chord tones!', moodTagZh: '即兴心法' },
      { timeSec: 5.5, lineZh: '放开手跟着伴奏玩起来，小音在舞台旁为你打拍子！', lineEn: 'Jam along with the backing track — XiaoYin has your beat!', moodTagZh: '毕业演出' },
    ],
  },
  'el-stage-1': {
    stageId: 'el-stage-1',
    titleZh: '电吉他模块一 · 乐队实用乐理与轻巧转位',
    titleEn: 'Electric Module 1 · Band Theory & Small Triads',
    imageSrc: '/teacher/intro-electric-1.webp',
    voice: 'electric',
    durationSec: 8,
    motif: [
      [0.2, 3, 5], [0.45, 4, 5], [0.7, 5, 3],
      [1.2, 3, 7], [1.45, 4, 8], [1.7, 5, 7],
      [2.3, 3, 9], [2.55, 4, 10], [2.8, 5, 8],
      [3.5, 3, 12], [3.8, 4, 12], [4.1, 5, 10],
      [5.0, 2, 5], [5.3, 3, 5], [5.6, 4, 5], [6.0, 5, 8],
    ],
    scenes: [
      { timeSec: 0, lineZh: '插上电吉他！欢迎来到小音的乐队排练房～', lineEn: 'Plug in! Welcome to XiaoYin’s live band rehearsal studio!', moodTagZh: '通电开场' },
      { timeSec: 2.7, lineZh: '进乐队别把六根弦全扫满！高音三弦小型转位才清透不打架！', lineEn: 'Skip muddy 6-string chords — crisp top-3 triads cut the mix!', moodTagZh: '乐队思维' },
      { timeSec: 5.4, lineZh: '看下方电吉他实时指板，5 分钟掌握跑场级数移调！', lineEn: 'Watch the live electric neck and master instant key shifts!', moodTagZh: '实战开演' },
    ],
  },
  'el-stage-2': {
    stageId: 'el-stage-2',
    titleZh: '电吉他模块二 · 失真护弦与 Funk 七步律动',
    titleEn: 'Electric Module 2 · Distortion Chugs & 7-Step Funk',
    imageSrc: '/teacher/intro-electric-1.webp',
    voice: 'electric',
    durationSec: 8,
    motif: [
      [0.2, 0, 0], [0.42, 0, 0], [0.64, 0, 0], [0.88, 0, 3], [1.18, 0, 5],
      [1.7, 0, 0], [1.92, 0, 0], [2.14, 0, 0], [2.38, 0, 6], [2.68, 0, 5],
      [3.4, 2, 6], [3.65, 3, 7], [3.9, 4, 7], [4.15, 5, 7],
      [4.7, 2, 7], [4.95, 3, 8], [5.2, 4, 8], [5.45, 5, 8],
    ],
    scenes: [
      { timeSec: 0, lineZh: '摇滚的帅气全在右手！掌根闷音马蹄音 + 乐队齐奏切口来了！', lineEn: 'Rock power lives in your right hand — palm-mute gallops!', moodTagZh: '摇滚引擎' },
      { timeSec: 2.8, lineZh: '还有超上头的 Funk 七步体系：16 分钟摆手腕永不停！', lineEn: 'Plus the 7-step Funk pendulum: keep that 16th wrist flowing!', moodTagZh: 'Funk 律动' },
      { timeSec: 5.5, lineZh: '跟着小音从 72 BPM 慢稳刷起，立刻弹出唱片级律动感！', lineEn: 'Lock in at 72 BPM with XiaoYin for record-grade groove!', moodTagZh: '燃起来' },
    ],
  },
  'el-stage-3': {
    stageId: 'el-stage-3',
    titleZh: '电吉他模块三 · 布鲁斯推揉与即兴 Solo 飞升',
    titleEn: 'Electric Module 3 · Blues Bends & Expressive Soloing',
    imageSrc: '/teacher/intro-electric-1.webp',
    voice: 'electric',
    durationSec: 8,
    motif: [
      [0.2, 3, 5], [0.5, 3, 7], [0.85, 3, 8], [1.2, 3, 7], [1.5, 3, 5],
      [2.0, 4, 8], [2.4, 5, 5], [2.8, 5, 8], [3.3, 5, 10],
      [4.0, 5, 8], [4.35, 5, 5], [4.7, 4, 8], [5.1, 4, 5], [5.6, 3, 7], [6.1, 2, 7],
    ],
    scenes: [
      { timeSec: 0, lineZh: '想让电吉他像人声一样会“唱歌”？秘密就是推弦、揉弦与加花！', lineEn: 'Make your guitar sing with expressive bends, vibrato & fills!', moodTagZh: 'Solo 灵魂' },
      { timeSec: 2.8, lineZh: '一颗 b5 蓝调经过音 + 模进乐句，四小节就能燃爆全场！', lineEn: 'One gritty b5 blue note + sequence licks ignite any stage!', moodTagZh: '大师乐句' },
      { timeSec: 5.5, lineZh: '戴上耳机开弹吧，小音陪你把每条经典乐句练进肌肉记忆！', lineEn: 'Let us lock every iconic lick straight into muscle memory!', moodTagZh: '巅峰通关' },
    ],
  },
};

export function getStageIntroConfig(stageId: string): StageIntroConfig {
  return STAGE_INTROS[stageId] ?? STAGE_INTROS['ac-stage-1'];
}

interface CourseIntroTheaterProps {
  stageId: string;
  lang: 'zh' | 'en';
  t: (zh: string, en: string) => string;
  /** Compact inline collapsible banner vs open cinema player */
  defaultOpen?: boolean;
  onStartPractice?: () => void;
}

export const CourseIntroTheater: React.FC<CourseIntroTheaterProps> = ({
  stageId,
  lang,
  t,
  defaultOpen = false,
  onStartPractice,
}) => {
  const cfg = useMemo(() => getStageIntroConfig(stageId), [stageId]);
  const [open, setOpen] = useState(defaultOpen);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  const rafRef = useRef<number>(0);
  const startTsRef = useRef<number>(0);
  const audioTimersRef = useRef<number[]>([]);

  const stopAll = () => {
    setPlaying(false);
    cancelAnimationFrame(rafRef.current);
    audioTimersRef.current.forEach((id) => window.clearTimeout(id));
    audioTimersRef.current = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
  };

  useEffect(() => {
    stopAll();
    setElapsedSec(0);
    return () => stopAll();
  }, [stageId]);

  const startPlayback = () => {
    stopAll();
    guitarSynth.unlock();
    setOpen(true);
    setPlaying(true);
    setElapsedSec(0);
    startTsRef.current = performance.now();

    // Schedule real Karplus-Strong guitar opening motif
    cfg.motif.forEach(([delaySec, sIdx, fret]) => {
      const tid = window.setTimeout(() => {
        guitarSynth.playStringFret(sIdx, fret, { volume: 0.56, voice: cfg.voice });
      }, Math.round(delaySec * 1000));
      audioTimersRef.current.push(tid);
    });

    // Optional warm Mandarin/English voiceover narration
    if (voiceOn && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const fullText = cfg.scenes.map((s) => (lang === 'zh' ? s.lineZh : s.lineEn)).join(' ');
        const utt = new SpeechSynthesisUtterance(fullText);
        utt.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
        utt.rate = 1.12;
        utt.pitch = 1.12;
        const voices = window.speechSynthesis.getVoices();
        const matched =
          lang === 'zh'
            ? voices.find((v) => /zh[-_]?CN/i.test(v.lang) && /Xiaoxiao|Tingting|Meijia|Natural|Google/i.test(v.name)) ||
              voices.find((v) => /zh/i.test(v.lang))
            : voices.find((v) => /en[-_]?US/i.test(v.lang));
        if (matched) utt.voice = matched;
        window.speechSynthesis.speak(utt);
      } catch {
        /* ignore */
      }
    }

    const step = (now: number) => {
      const sec = (now - startTsRef.current) / 1000;
      if (sec >= cfg.durationSec) {
        setElapsedSec(cfg.durationSec);
        setPlaying(false);
        return;
      }
      setElapsedSec(sec);
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const activeScene = useMemo(() => {
    let hit = cfg.scenes[0];
    for (const s of cfg.scenes) {
      if (elapsedSec >= s.timeSec) hit = s;
    }
    return hit;
  }, [cfg.scenes, elapsedSec]);

  const progressPct = Math.min(100, (elapsedSec / cfg.durationSec) * 100);
  // Subtle Ken Burns zoom (1.00 -> 1.09) and horizontal drift (-1.5% -> +1.5%)
  const kenBurnsScale = 1 + (progressPct / 100) * 0.085;
  const kenBurnsX = -1.2 + (progressPct / 100) * 2.4;

  if (!open) {
    return (
      <button
        type="button"
        data-testid="course-intro-trigger"
        onClick={startPlayback}
        className="w-full ios-group p-2.5 flex items-center gap-3 text-left active:scale-[0.99] transition hover:border-[var(--accent)]/40"
        style={{
          backgroundImage:
            cfg.voice === 'electric'
              ? 'linear-gradient(120deg, rgba(14,165,233,0.10) 0%, rgba(250,45,72,0.06) 100%)'
              : 'linear-gradient(120deg, rgba(250,45,72,0.08) 0%, rgba(255,149,0,0.08) 100%)',
        }}
      >
        <div className="relative w-16 h-10 rounded-[10px] overflow-hidden shrink-0 border border-white/40 shadow-xs bg-slate-900">
          <img
            src={cfg.imageSrc}
            alt={cfg.titleZh}
            className="w-full h-full object-cover"
          />
          <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
            <span className="w-6 h-6 rounded-full bg-white/95 text-[#FA2D48] inline-flex items-center justify-center shadow-sm">
              <Play className="w-3 h-3 fill-current ml-0.5" />
            </span>
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-[#FA2D48] text-white text-[9.5px] font-bold shrink-0">
              {t('8秒片头', '8s Intro')}
            </span>
            <span className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
              {lang === 'zh' ? cfg.titleZh.replace(/^第.+套开篇 · |^电吉他模块. · /, '') : cfg.titleEn}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
            {t('点播放看小音老师原声开场导学，立刻进入状态～', 'Watch XiaoYin’s 8-second anime opening with live guitar!')}
          </p>
        </div>
        <Film className="w-4 h-4 text-[var(--accent)] shrink-0" />
      </button>
    );
  }

  return (
    <section
      data-testid="course-intro-theater"
      className="rounded-[20px] overflow-hidden bg-slate-950 text-white shadow-lg border border-white/10 relative"
    >
      {/* 16:10 Mobile / 16:9 Desktop Anime Key Visual Canvas with Ken Burns Motion */}
      <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-slate-900">
        <img
          src={cfg.imageSrc}
          alt={cfg.titleZh}
          className="w-full h-full object-cover will-change-transform"
          style={{
            transform: `scale(${kenBurnsScale.toFixed(4)}) translateX(${kenBurnsX.toFixed(2)}%)`,
            transition: playing ? 'none' : 'transform 400ms ease-out',
          }}
        />
        {/* Bottom Cinematic Legibility Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.04) 36%, rgba(0,0,0,0.22) 64%, rgba(0,0,0,0.88) 100%)',
          }}
        />

        {/* Top Chrome Overlay */}
        <div className="absolute top-2.5 inset-x-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[11px] font-bold">
            <Sparkles className="w-3 h-3 text-[#FFD60A]" />
            <span>{activeScene.moodTagZh}</span>
            <span className="text-white/65 font-readout">
              {elapsedSec.toFixed(1)}s / {cfg.durationSec}s
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVoiceOn((v) => !v)}
              aria-label={voiceOn ? t('关闭语音旁白', 'Mute narration') : t('开启语音旁白', 'Enable narration')}
              className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-md border border-white/15 inline-flex items-center justify-center text-white/90"
            >
              {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopAll();
                setOpen(false);
              }}
              aria-label={t('收起片头', 'Close intro')}
              className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-md border border-white/15 inline-flex items-center justify-center text-white/90"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Play Overlay when paused/finished */}
        {!playing && (
          <button
            type="button"
            onClick={startPlayback}
            aria-label={t('播放片头', 'Play intro')}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-13 h-13 rounded-full bg-[#FA2D48]/92 text-white inline-flex items-center justify-center shadow-xl active:scale-95 transition"
          >
            {elapsedSec >= cfg.durationSec - 0.1 ? (
              <RotateCcw className="w-5 h-5" />
            ) : (
              <Play className="w-6 h-6 fill-current ml-0.5" />
            )}
          </button>
        )}

        {/* Anime Subtitle Dialogue Card (Compact so guitar & hands stay visible) */}
        <div className="absolute bottom-2 inset-x-2.5 space-y-1.5">
          <div className="flex items-end gap-2">
            <img
              src="/teacher/xiaoyin-avatar.webp"
              alt="小音老师"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              className="w-8 h-8 rounded-full object-cover border-2 border-[#FA2D48] shadow-md shrink-0"
            />
            <div className="flex-1 min-w-0 rounded-[11px] bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-1">
              <div className="text-[9.5px] font-extrabold text-[#FF6B81] leading-tight">
                {t('小音老师', 'XiaoYin')}
              </div>
              <p className="text-[12px] sm:text-[13px] font-semibold text-white leading-snug">
                {lang === 'zh' ? activeScene.lineZh : activeScene.lineEn}
              </p>
            </div>
          </div>

          {/* Sleek Progress Bar + Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (playing ? stopAll() : startPlayback())}
              className="h-6 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-[10.5px] font-bold inline-flex items-center gap-1 shrink-0"
            >
              {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              {playing ? t('暂停', 'Pause') : elapsedSec > 0.2 ? t('重播', 'Replay') : t('播放', 'Play')}
            </button>
            <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#FA2D48]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {onStartPractice && (
              <button
                type="button"
                onClick={() => {
                  stopAll();
                  setOpen(false);
                  onStartPractice();
                }}
                className="h-6 px-2.5 rounded-full bg-[#FA2D48] text-white text-[10.5px] font-bold shrink-0"
              >
                {t('去练琴 →', 'Practice →')}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
