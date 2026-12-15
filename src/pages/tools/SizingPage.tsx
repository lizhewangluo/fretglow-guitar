import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Ruler, MapPin, ShieldCheck } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, type GuitarVoice } from '../../audio/guitarSynth';
import { findChordByName } from '../../data/chords';

const RULER_MARKS = [100, 120, 140, 160, 185] as const;

export const SizingPage: React.FC = () => {
  const { lang, t, setVoice, setStoreModalOpen } = useApp();
  const [heightCm, setHeightCm] = useState(135);
  const [playingType, setPlayingType] = useState<GuitarVoice | null>(null);
  const auditionTimersRef = useRef<number[]>([]);

  const clearAuditionTimers = () => {
    auditionTimersRef.current.forEach((id) => window.clearTimeout(id));
    auditionTimersRef.current = [];
  };

  useEffect(() => () => clearAuditionTimers(), []);

  const rec =
    heightCm < 115
      ? {
          inchZh: '30 寸（1/2 琴）',
          inchEn: '30" (1/2 Size)',
          ageZh: '5–6 岁',
          ageEn: 'Ages 5–6',
          descZh: '超轻小巧琴身，优先选古典尼龙弦保护稚嫩指尖。',
          descEn: 'Ultra-light body — nylon strings recommended for young fingertips.',
        }
      : heightCm < 130
        ? {
            inchZh: '34 寸（3/4 琴）',
            inchEn: '34" (3/4 Size)',
            ageZh: '6–8 岁',
            ageEn: 'Ages 6–8',
            descZh: '小学低年级黄金启蒙尺寸，抱琴不耸肩、换和弦轻松不勒胸。',
            descEn: 'Ergonomic beginner reach without shoulder strain.',
          }
        : heightCm < 148
          ? {
              inchZh: '36 寸（旅行 / 少儿标准）',
              inchEn: '36" (Travel / Youth)',
              ageZh: '8–11 岁',
              ageEn: 'Ages 8–11',
              descZh: '少儿与小个子女生舒适黄金尺码，音量与手感平衡兼得。',
              descEn: 'Balanced acoustic projection and effortless left-hand reach.',
            }
          : heightCm < 160
            ? {
                inchZh: '38–39 寸（标准古典 / 民谣）',
                inchEn: '38–39" (Concert / Small Folk)',
                ageZh: '11–14 岁 / 成人小手',
                ageEn: 'Ages 11–14 / Petite Adults',
                descZh: '青少年与女生弹唱顺手尺寸，古典 39 寸已是标准考级全尺寸。',
                descEn: 'Full classical concert size or sleek folk body.',
              }
            : {
                inchZh: '40–41 寸（全尺寸）',
                inchEn: '40–41" (Full Size)',
                ageZh: '14 岁以上 / 成人',
                ageEn: 'Ages 14+ / Adults',
                descZh: '40 寸 OM/GA 桶舒适均衡，41 寸 D 桶共鸣浑厚饱满。',
                descEn: '40" OM/GA for balanced comfort, 41" Dreadnought for bold resonance.',
              };

  const auditionGuitar = (v: GuitarVoice) => {
    clearAuditionTimers();
    setPlayingType(v);
    setVoice(v);
    const seq = ['C', 'G/B', 'Am', 'Fmaj7'];
    seq.forEach((chName, idx) => {
      const ch = findChordByName(chName);
      if (idx === 0) {
        guitarSynth.arpeggioChord(ch.frets, { stepSec: 0.14, voice: v, volume: 0.62 });
      } else {
        const t1 = window.setTimeout(() => {
          guitarSynth.arpeggioChord(ch.frets, { stepSec: 0.14, voice: v, volume: 0.62 });
          if (idx === seq.length - 1) {
            const tEnd = window.setTimeout(() => setPlayingType(null), 900);
            auditionTimersRef.current.push(tEnd);
          }
        }, idx * 850);
        auditionTimersRef.current.push(t1);
      }
    });
  };

  const guitars: {
    id: GuitarVoice;
    nameZh: string;
    nameEn: string;
    tagZh: string;
    tagEn: string;
    stringsZh: string;
    stringsEn: string;
    suitZh: string;
    suitEn: string;
  }[] = [
    {
      id: 'acoustic',
      nameZh: '民谣吉他（钢弦）',
      nameEn: 'Acoustic Steel',
      tagZh: '清亮穿透 · 弹唱热门',
      tagEn: 'Crisp & Bright · Pop/Folk',
      stringsZh: '磷铜钢弦 · 指板偏窄',
      stringsEn: 'Steel strings · Narrower neck',
      suitZh: '适合 8 岁以上及成人自弹自唱、流行民谣与校园演出。',
      suitEn: 'Great for ages 8+ & adults singing pop, folk, and strumming.',
    },
    {
      id: 'classical',
      nameZh: '古典吉他（尼龙弦）',
      nameEn: 'Classical Nylon',
      tagZh: '温润柔和 · 少儿护手',
      tagEn: 'Warm & Soft · Gentle Touch',
      stringsZh: '尼龙弦不勒手 · 指板较宽',
      stringsEn: 'Nylon strings · Wider spacing',
      suitZh: '适合 5–10 岁少儿启蒙、考级独奏与温柔指弹。',
      suitEn: 'Ideal for ages 5–10 beginners, classical grades & fingerstyle.',
    },
    {
      id: 'electric',
      nameZh: '电吉他（清音 / 摇滚）',
      nameEn: 'Electric Guitar',
      tagZh: '弦软好按 · 风格百变',
      tagEn: 'Low Action · Versatile',
      stringsZh: '细钢弦省力 · 需配音箱',
      stringsEn: 'Light gauge · Needs amp',
      suitZh: '适合喜欢摇滚/流行/乐队与即兴独奏的学员。',
      suitEn: 'Built for rock, blues, band grooves, and expressive lead solos.',
    },
  ];

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* 1. Height-to-Size Proportional Vernier Ruler */}
      <section className="surface-card rounded-[20px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ruler className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <h1 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
              {t('身高 × 吉他尺寸黄金标尺', 'Height × Guitar Size Calculator')}
            </h1>
          </div>
          <span className="shrink-0 text-[11px] font-semibold font-readout px-2.5 py-1 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]">
            EP.04
          </span>
        </div>

        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
          {t(
            '切忌“买大一号多用几年”的误区——琴身过大够不到 1 品，极易因手腕酸痛在前两周放弃。',
            'Avoid oversized guitars — comfortable left-hand reach keeps beginners progressing.'
          )}
        </p>

        <div className="space-y-2 pt-1">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {t('拖动选择演奏者身高', 'Player Height')}
            </span>
            <span className="text-[26px] font-bold font-readout text-[var(--accent)]">
              {heightCm} <span className="text-[14px] font-semibold">cm</span>
            </span>
          </div>
          <input
            type="range"
            min={100}
            max={185}
            value={heightCm}
            aria-label={t('演奏者身高', 'Player height cm')}
            onChange={(e) => setHeightCm(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          {/* Mathematically Proportional Scale Markings */}
          <div className="relative h-5 text-[10.5px] font-semibold font-readout text-[var(--text-muted)]">
            {RULER_MARKS.map((cm, idx) => {
              const pct = ((cm - 100) / (185 - 100)) * 100;
              const align =
                idx === 0
                  ? 'translate-x-0'
                  : idx === RULER_MARKS.length - 1
                    ? '-translate-x-full'
                    : '-translate-x-1/2';
              return (
                <span
                  key={cm}
                  className={`absolute top-0 ${align}`}
                  style={{ left: `${pct}%` }}
                >
                  {cm}
                </span>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-[14px] bg-[var(--bg-soft)] border border-[var(--border-subtle)] space-y-1">
          <div className="text-[12px] font-semibold text-[var(--accent)]">
            {t('推荐尺码', 'Recommended Size')} · {lang === 'zh' ? rec.ageZh : rec.ageEn}
          </div>
          <div className="text-[22px] font-bold text-[var(--text-primary)]">
            {lang === 'zh' ? rec.inchZh : rec.inchEn}
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)] pt-0.5 leading-relaxed">
            {lang === 'zh' ? rec.descZh : rec.descEn}
          </p>
        </div>
      </section>

      {/* 2. Same-Progression 3-Guitar Audition */}
      <section className="surface-card rounded-[20px] p-5 space-y-3">
        <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
          {t('同一段和弦 · 三种吉他原声听辨（点击试听）', 'Compare All 3 Guitar Voices Live')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {guitars.map((g) => {
            const active = playingType === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => auditionGuitar(g.id)}
                className={`text-left p-3.5 rounded-[14px] border transition space-y-1.5 ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                    : 'bg-[var(--bg-soft)] border-transparent hover:border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[13.5px] text-[var(--text-primary)]">
                    {lang === 'zh' ? g.nameZh : g.nameEn}
                  </span>
                  <Volume2
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[var(--accent)] animate-pulse' : 'text-[var(--text-muted)]'
                    }`}
                  />
                </div>
                <div className="text-[11.5px] font-semibold text-[var(--accent)]">
                  {lang === 'zh' ? g.tagZh : g.tagEn}
                </div>
                <div className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  {lang === 'zh' ? g.stringsZh : g.stringsEn}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                  {lang === 'zh' ? g.suitZh : g.suitEn}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 12th-Fret 2.5mm Action Check */}
      <section className="surface-card rounded-[20px] p-5 space-y-3">
        <h2 className="text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[var(--color-ok)] shrink-0" />
          {t('买琴/旧琴必验：12 品 2.5mm 弦距体检法', '12th-Fret 2.5mm Action Check')}
        </h2>
        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
          {t(
            '把一枚 1 元硬币（约 1.85mm）叠一张银行卡（合计约 2.6mm）轻塞进第 12 品「品丝顶面到 6 弦底面」之间：刚好轻触即为理想手感；若超过 3.5mm 按弦会极度吃力，需调节琴颈钢筋与下弦枕。',
            'Measure the gap between the 12th fret crown and the bottom of the 6th string: ~2.5mm is comfortable; >3.5mm needs a truss-rod or saddle setup.'
          )}
        </p>

        <div className="p-3.5 rounded-[14px] bg-[var(--bg-soft)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-[12px] space-y-0.5">
            <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              {t('河北邢台临城本地 · 免费公益验琴 / 调弦距', 'Local Free Setup Check & Trial')}
            </div>
            <p className="text-[var(--text-muted)]">
              {t('佳茵乐器教研团队提供免费手感诊断，无论是否本店购琴都欢迎带琴检测。', 'Jiayin Music offers free string-action checks for local learners.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStoreModalOpen(true)}
            className="shrink-0 px-4 h-9 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold active:scale-95 transition"
          >
            {t('查看门店与预约', 'Local Service')}
          </button>
        </div>
      </section>
    </div>
  );
};
