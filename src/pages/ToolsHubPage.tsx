import React from 'react';
import { Link } from 'react-router-dom';
import {
  Gauge,
  ShieldCheck,
  Activity,
  BookOpen,
  Grid3X3,
  Layers,
  Compass,
  GraduationCap,
  Ruler,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_CHORDS } from '../data/chords';
import { THEORY_LESSONS } from '../data/theoryLessons';

export const ToolsHubPage: React.FC = () => {
  const { lang, t, stats } = useApp();

  const tools = [
    {
      to: '/tools/checkup',
      icon: ShieldCheck,
      badgeZh: '王牌独家',
      badgeEn: 'Signature',
      titleZh: '10 秒逐弦绿色体检',
      titleEn: '10s Green String Checkup',
      descZh: '麦克风逐弦听诊打品与哑音，实时给出「靠品丝·立指尖·留虎口」微调纠错',
      descEn: 'Real-time mic checkup for fret buzz & muted strings with instant micro-fix tips',
      tint: 'from-emerald-500/15 to-teal-500/10 border-emerald-500/30',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      to: '/tools/tuner',
      icon: Gauge,
      titleZh: '智能调音器',
      titleEn: 'Smart Chromatic Tuner',
      descZh: '标准 EADGBE / DADGAD / Drop D，高精度 YIN 麦克风拾音与基准音发声',
      descEn: 'Precision YIN pitch detection for EADGBE, Drop D & DADGAD + A440 calibration',
      tint: 'from-cyan-500/15 to-sky-500/10 border-cyan-500/25',
      iconColor: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      to: '/tools/metronome',
      icon: Activity,
      titleZh: '可视化节拍齿轮',
      titleEn: 'Rhythm Gears Metronome',
      descZh: '7 档古典速标、反拍 2&4、三连音/十六分切分、敲击测速与 3 种音色',
      descEn: 'Visual rotating gear, 7 tempo presets, backbeat 2&4, subdivisions & tap tempo',
      tint: 'from-amber-500/15 to-orange-500/10 border-amber-500/25',
      iconColor: 'text-amber-600 dark:text-amber-400',
    },
    {
      to: '/tools/chords',
      icon: BookOpen,
      badgeZh: `${ALL_CHORDS.length} 组`,
      badgeEn: `${ALL_CHORDS.length} chords`,
      titleZh: '全能和弦字典',
      titleEn: 'Chord Dictionary',
      descZh: '10 大分类、V4.5 四指永久色码指法图、原声试听与听感/技巧/曲目精讲',
      descEn: '10 categories, V4.5 color-coded diagrams, strum/arpeggio audio & musical tips',
      tint: 'from-rose-500/15 to-pink-500/10 border-rose-500/25',
      iconColor: 'text-rose-600 dark:text-rose-400',
    },
    {
      to: '/tools/fretboard',
      icon: Grid3X3,
      titleZh: '交互指板反查器',
      titleEn: 'Fretboard Reverse Inspector',
      descZh: '点按任意品格实时反查和弦名与音程构成，支持「4 锚点 + 八度闪电」叠加',
      descEn: 'Click any frets for instant chord recognition, intervals & 4-anchor octave overlay',
      tint: 'from-violet-500/15 to-indigo-500/10 border-violet-500/25',
      iconColor: 'text-violet-600 dark:text-violet-400',
    },
    {
      to: '/tools/caged',
      icon: Layers,
      titleZh: 'CAGED 全指板系统',
      titleEn: 'CAGED System Explorer',
      descZh: '12 调 × 5 块开放和弦拼图咬合演示，3 分钟从 1 品打通到 12 品',
      descEn: '12 keys × 5 interlocking color shapes connecting open chords across the neck',
      tint: 'from-fuchsia-500/15 to-purple-500/10 border-fuchsia-500/25',
      iconColor: 'text-fuchsia-600 dark:text-fuchsia-400',
    },
    {
      to: '/tools/circle',
      icon: Compass,
      titleZh: '五度圈 & 变调夹时钟',
      titleEn: 'Circle of 5ths & Capo Clock',
      descZh: '旋转查看 12 调顺阶和弦与 T-S-D 功能，内置「C/G 指型通吃 12 调」变调夹速算',
      descEn: 'Interactive Circle of Fifths + Capo Semitone Clock (C & G shapes cover all 12 keys)',
      tint: 'from-blue-500/15 to-cyan-500/10 border-blue-500/25',
      iconColor: 'text-blue-600 dark:text-blue-400',
    },
    {
      to: '/tools/theory',
      icon: GraduationCap,
      badgeZh: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
      badgeEn: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
      titleZh: '互动乐理百科',
      titleEn: 'Interactive Theory Hub',
      descZh: '5 分钟乐理入门路径 + 15 课可发声记忆口诀，告别枯燥死记硬背',
      descEn: '5-minute starter path + 15 playable interactive lessons with mastery tracking',
      tint: 'from-indigo-500/15 to-sky-500/10 border-indigo-500/25',
      iconColor: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      to: '/tools/sizing',
      icon: Ruler,
      badgeZh: '选琴避坑',
      badgeEn: 'Buyer Guide',
      titleZh: '选琴尺码与三琴听辨',
      titleEn: 'Kids Sizing & 3-Guitar A/B/C',
      descZh: '输入身高秒查 30–41 寸黄金尺寸，同曲试听民谣/古典/电吉他 + 12 品弦距自检',
      descEn: 'Height-to-guitar sizing ruler, Acoustic vs Classical vs Electric audio compare & action check',
      tint: 'from-orange-500/15 to-amber-500/10 border-orange-500/25',
      iconColor: 'text-orange-600 dark:text-orange-400',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
          {t('全能吉他工具箱 · 全部免费开放', 'GUITAR TOOLKIT · ALL FREE')}
        </div>
        <h1 className="text-2xl font-extrabold text-[var(--text-primary)] mt-0.5">
          {t('随时掏出来就能用的专业工具', 'Studio-Grade Tools in Your Pocket')}
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {tools.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-3xl p-4 sm:p-5 bg-gradient-to-br ${item.tint} border hover:scale-[1.01] transition-all flex flex-col justify-between gap-3 group`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--bg-card)] shadow-xs flex items-center justify-center">
                    <Icon className={`w-5 h-5 ${item.iconColor}`} />
                  </div>
                  {item.badgeZh && (
                    <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs">
                      {lang === 'zh' ? item.badgeZh : item.badgeEn}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-base font-extrabold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                  {lang === 'zh' ? item.titleZh : item.titleEn}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {lang === 'zh' ? item.descZh : item.descEn}
                </p>
              </div>
              <div className="flex items-center justify-end text-xs font-bold text-[var(--text-secondary)] group-hover:text-[var(--accent)]">
                <span>{t('立即打开', 'Open')}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
