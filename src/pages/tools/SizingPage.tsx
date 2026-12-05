import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Volume2, Ruler, MapPin, ShieldCheck } from 'lucide-react';
import { useApp } from '../../services/appState';
import { guitarSynth, type GuitarVoice } from '../../audio/guitarSynth';
import { findChordByName } from '../../data/chords';

/**
 * Jiayin Signature Buyer & Parent Tool (EP.04):
 * Kids Height-to-Guitar Sizing Ruler + Acoustic/Classical/Electric Live Audio Compare + 12th Fret Action Check
 */
export const SizingPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, setVoice, setStoreModalOpen } = useApp();
  const [heightCm, setHeightCm] = useState(135);
  const [playingType, setPlayingType] = useState<GuitarVoice | null>(null);

  const rec =
    heightCm < 115
      ? { inch: '30 寸（1/2 琴）', age: '5–6 岁', descZh: '超轻小巧琴身，优先选古典尼龙弦保护稚嫩指尖！', descEn: '30" (1/2 size) — nylon strings recommended for tiny fingers.' }
      : heightCm < 130
        ? { inch: '34 寸（3/4 琴）', age: '6–8 岁', descZh: '小学低年级黄金启蒙尺寸，抱琴不耸肩、换和弦轻松不勒胸！', descEn: '34" (3/4 size) — ergonomic comfort without shoulder strain.' }
        : heightCm < 148
          ? { inch: '36 寸（旅行/少儿标准）', age: '8–11 岁', descZh: '少儿与小个子女生最舒适黄金尺码，音量与手感完美平衡！', descEn: '36" — balanced resonance and effortless left-hand reach.' }
          : heightCm < 160
            ? { inch: '38–39 寸（标准古典/民谣）', age: '11–14 岁 / 成人小手', descZh: '青少年与女生弹唱最顺手尺寸，古典 39 寸已是标准考级全尺寸。', descEn: '38–39" — full classical concert size or sleek folk body.' }
            : { inch: '40–41 寸（全尺寸）', age: '14 岁以上 / 成人', descZh: '40 寸 OM/GA 桶舒适均衡，41 寸 D 桶共鸣浑厚大气。', descEn: '40–41" full size — rich acoustic projection.' };

  const auditionGuitar = (v: GuitarVoice) => {
    setPlayingType(v);
    setVoice(v);
    const seq = ['C', 'G/B', 'Am', 'Fmaj7'];
    seq.forEach((chName, idx) => {
      const ch = findChordByName(chName);
      guitarSynth.arpeggioChord(ch.frets, { stepSec: 0.14, voice: v, volume: 0.62 });
      if (idx > 0) {
        window.setTimeout(() => {
          guitarSynth.arpeggioChord(ch.frets, { stepSec: 0.14, voice: v, volume: 0.62 });
          if (idx === seq.length - 1) window.setTimeout(() => setPlayingType(null), 900);
        }, idx * 850);
      }
    });
  };

  const guitars: { id: GuitarVoice; nameZh: string; nameEn: string; tagZh: string; stringsZh: string; suitZh: string }[] = [
    {
      id: 'acoustic',
      nameZh: '民谣吉他 (钢弦)',
      nameEn: 'Acoustic Steel',
      tagZh: '清亮穿透 · 弹唱最热',
      stringsZh: '磷铜钢弦 · 指板偏窄',
      suitZh: '适合 8 岁以上及成人自弹自唱、流行民谣、校园表演',
    },
    {
      id: 'classical',
      nameZh: '古典吉他 (尼龙弦)',
      nameEn: 'Classical Nylon',
      tagZh: '温润柔和 · 少儿护手',
      stringsZh: '尼龙弦不勒手 · 指板较宽',
      suitZh: '适合 5–10 岁少儿启蒙美育、考级独奏与温柔指弹',
    },
    {
      id: 'electric',
      nameZh: '电吉他 (清音/摇滚)',
      nameEn: 'Electric Guitar',
      tagZh: '弦软好按 · 风格百变',
      stringsZh: '细钢弦超省力 · 需接音箱',
      suitZh: '适合喜欢摇滚/流行/动漫乐队、想学帅气即兴 SOLO 的孩子与成人',
    },
  ];

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/tools')} className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)]">
          <ArrowLeft className="w-4 h-4" />
          {t('工具箱', 'Tools')}
        </button>
        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
          EP.04 {t('家长选琴避坑指南', 'Sizing & Buyer Guide')}
        </span>
      </div>

      {/* 1. Height-to-Size Interactive Ruler */}
      <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Ruler className="w-5 h-5 text-[var(--accent)]" />
          <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
            {t('身高 × 吉他尺寸黄金标尺', 'Height × Guitar Size Calculator')}
          </h1>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          {t('千万别抱“买大一号多用几年”的误区——琴太大够不到 1 品，90% 的孩子第一周就会因为手酸放弃！', 'Avoid buying oversized guitars — comfortable reach keeps beginners smiling through week one!')}
        </p>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-sm font-extrabold">
            <span className="text-[var(--text-secondary)]">{t('拖动选择演奏者身高', 'Player Height')}</span>
            <span className="text-2xl text-[var(--accent)] tabular-nums">{heightCm} cm</span>
          </div>
          <input
            type="range"
            min={100}
            max={185}
            value={heightCm}
            onChange={(e) => setHeightCm(Number(e.target.value))}
            className="w-full accent-[#FF2D55]"
          />
          <div className="flex justify-between text-[10px] font-bold text-[var(--text-muted)]">
            <span>100cm</span>
            <span>120cm</span>
            <span>135cm</span>
            <span>155cm</span>
            <span>185cm</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-500/10 to-amber-500/12 border border-[var(--accent)]/25 space-y-1">
          <div className="text-xs font-bold text-[var(--accent)]">
            {t('推荐黄金尺码', 'Recommended Size')} · {rec.age}
          </div>
          <div className="text-2xl font-black text-[var(--text-primary)]">{rec.inch}</div>
          <p className="text-xs text-[var(--text-secondary)] pt-0.5">{rec.descZh}</p>
        </div>
      </section>

      {/* 2. Same-Song 3-Guitar Real Audio Comparison */}
      <section className="surface-card rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[var(--text-primary)]">
          🎧 {t('同一段和弦 · 三种吉他真声听辨（点击试听）', 'Compare All 3 Guitar Voices Live')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {guitars.map((g) => {
            const active = playingType === g.id;
            return (
              <button
                key={g.id}
                onClick={() => auditionGuitar(g.id)}
                className={`text-left p-4 rounded-2xl border transition-all space-y-2 ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] scale-[1.01]'
                    : 'bg-[var(--bg-soft)] border-transparent hover:border-[var(--accent)]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sm text-[var(--text-primary)]">{g.nameZh}</span>
                  <Volume2 className={`w-4 h-4 ${active ? 'text-[var(--accent)] animate-pulse' : 'text-[var(--text-muted)]'}`} />
                </div>
                <div className="text-[11px] font-bold text-[var(--accent)]">{g.tagZh}</div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">{g.stringsZh}</div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{g.suitZh}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 12th-Fret 2.5mm Coin Action Self-Check + Subtle Local Care Card */}
      <section className="surface-card rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          {t('买琴/旧琴必验：12 品 2.5mm 硬币弦距体检法', '12th-Fret 2.5mm Action Check')}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {t(
            '把一枚 1 元硬币（约 1.85mm）或叠一张银行卡（合计约 2.6mm）轻塞进第 12 品「品丝顶面到 6 弦底面」之间：刚好轻触即为黄金手感；若能塞进两枚硬币（>3.5mm），按弦会极度费力疼痛，必须找技师调节琴颈钢筋与下弦枕！',
            'Slide a ~2.5mm gauge between the 12th fret wire and 6th string. Higher than 3.5mm causes painful action and needs a professional truss-rod / saddle setup.'
          )}
        </p>

        <div className="p-4 rounded-2xl bg-[var(--bg-soft)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <div className="font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
              {t('河北邢台临城本地 · 免费公益验琴 / 调弦距 / 约体验课', 'Local In-Store Free Setup Check & Trial')}
            </div>
            <p className="text-[var(--text-muted)]">
              {t('佳茵乐器教研团队提供免费手感诊断，无论是否本店购琴都欢迎带琴检测。', 'Crafted by Jiayin Music (Lincheng, Hebei) — free action check for local learners.')}
            </p>
          </div>
          <button
            onClick={() => setStoreModalOpen(true)}
            className="shrink-0 px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-extrabold"
          >
            {t('查看门店与预约', 'Local Service')}
          </button>
        </div>
      </section>
    </div>
  );
};
