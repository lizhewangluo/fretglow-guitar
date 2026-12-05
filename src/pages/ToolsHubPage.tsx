import React from 'react';
import { useNavigate } from 'react-router-dom';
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
  Wand2,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_CHORDS } from '../data/chords';
import { THEORY_LESSONS } from '../data/theoryLessons';
import { IosListRow, IosSquircleIcon } from '../components/IosPrimitives';

interface ToolDef {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  titleZh: string;
  titleEn: string;
  subZh: string;
  subEn: string;
  valueZh?: string;
  valueEn?: string;
}

export const ToolsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang, t, stats } = useApp();

  const sections: { headerZh: string; headerEn: string; items: ToolDef[] }[] = [
    {
      headerZh: 'AI 动效微课与助学（双模式）',
      headerEn: 'AI VIDEO BOARD STUDIO',
      items: [
        {
          to: '/studio',
          icon: Wand2,
          bg: 'linear-gradient(135deg, #FA2D48 0%, #5856D6 100%)',
          titleZh: 'AI 动态板书讲题室',
          titleEn: 'AI Dynamic Board Studio',
          subZh: '拍照出语音板书动画 · 吉他乐理/识谱 + 小初高数理化作业',
          subEn: 'Photo-to-narrated board lessons for guitar & STEM homework',
          valueZh: '新上线',
          valueEn: 'NEW',
        },
      ],
    },
    {
      headerZh: '调音与听诊',
      headerEn: 'TUNING & DIAGNOSTICS',
      items: [
        {
          to: '/tools/checkup',
          icon: ShieldCheck,
          bg: '#34C759',
          titleZh: '10 秒逐弦绿色体检',
          titleEn: '10s Green String Checkup',
          subZh: '麦克风逐弦听诊打品与哑音，实时纠错',
          subEn: 'Mic-guided fret buzz & muted string checkup',
          valueZh: '独家',
          valueEn: 'Pro',
        },
        {
          to: '/tools/tuner',
          icon: Gauge,
          bg: '#007AFF',
          titleZh: '智能调音器',
          titleEn: 'Chromatic Tuner',
          subZh: '标准 EADGBE / Drop D / DADGAD 高精度拾音',
          subEn: 'Precision YIN pitch detection + reference tones',
        },
        {
          to: '/tools/metronome',
          icon: Activity,
          bg: '#FF9500',
          titleZh: '可视化节拍齿轮',
          titleEn: 'Rhythm Gears Metronome',
          subZh: '7 档速标、2&4 反拍、三连音与敲击测速',
          subEn: 'Visual gear, 7 tempos, backbeat 2&4 & tap BPM',
        },
      ],
    },
    {
      headerZh: '指板与和声',
      headerEn: 'FRETBOARD & HARMONY',
      items: [
        {
          to: '/tools/chords',
          icon: BookOpen,
          bg: '#FA2D48',
          titleZh: '全能和弦字典',
          titleEn: 'Chord Dictionary',
          subZh: '10 大分类、四指色码指法图与原声试听',
          subEn: '10 categories, V4.5 color diagrams & audio',
          valueZh: `${ALL_CHORDS.length} 组`,
          valueEn: `${ALL_CHORDS.length}`,
        },
        {
          to: '/tools/fretboard',
          icon: Grid3X3,
          bg: '#AF52DE',
          titleZh: '交互指板反查器',
          titleEn: 'Fretboard Inspector',
          subZh: '点按品格反查和弦名、音程与 4 锚点八度',
          subEn: 'Tap frets for instant chord & interval ID',
        },
        {
          to: '/tools/caged',
          icon: Layers,
          bg: '#5856D6',
          titleZh: 'CAGED 全指板系统',
          titleEn: 'CAGED Explorer',
          subZh: '12 调 × 5 块开放指型咬合全颈打通',
          subEn: '5 interlocking shapes across 12 keys',
        },
        {
          to: '/tools/circle',
          icon: Compass,
          bg: '#30B0C7',
          titleZh: '五度圈与变调夹时钟',
          titleEn: 'Circle of 5ths & Capo',
          subZh: '12 调顺阶和弦与 C/G 指型变调夹速算',
          subEn: 'Diatonic chords & instant capo semitone wheel',
        },
      ],
    },
    {
      headerZh: '乐理与选琴',
      headerEn: 'THEORY & GEAR',
      items: [
        {
          to: '/tools/theory',
          icon: GraduationCap,
          bg: '#007AFF',
          titleZh: '互动乐理百科',
          titleEn: 'Interactive Theory',
          subZh: '5 分钟入门路径与 15 课可发声图解',
          subEn: '15 playable lessons with mastery progress',
          valueZh: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
          valueEn: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
        },
        {
          to: '/tools/sizing',
          icon: Ruler,
          bg: '#FF6B35',
          titleZh: '选琴尺码与三琴听辨',
          titleEn: 'Sizing & 3-Guitar A/B/C',
          subZh: '身高查 30–41 寸尺寸、民谣/古典/电吉对比',
          subEn: 'Height ruler, acoustic/nylon/electric compare',
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      {/* Native iOS Large Title */}
      <div className="pt-0.5">
        <h1 className="ios-large-title">{t('工具箱', 'Tools')}</h1>
        <p className="text-[14px] text-[var(--text-muted)] mt-1">
          {t('9 款专业吉他工具，全部永久免费开放', '9 studio-grade guitar utilities, always free')}
        </p>
      </div>

      {/* Authentic iOS Settings Inset Grouped Sections */}
      {sections.map((sec) => (
        <div key={sec.headerEn}>
          <div className="ios-section-header">{lang === 'zh' ? sec.headerZh : sec.headerEn}</div>
          <section className="ios-group overflow-hidden">
            {sec.items.map((item, idx) => {
              const Icon = item.icon;
              return (
                <IosListRow
                  key={item.to}
                  icon={
                    <IosSquircleIcon bg={item.bg}>
                      <Icon className="w-[17px] h-[17px]" />
                    </IosSquircleIcon>
                  }
                  title={lang === 'zh' ? item.titleZh : item.titleEn}
                  subtitle={lang === 'zh' ? item.subZh : item.subEn}
                  value={lang === 'zh' ? item.valueZh : item.valueEn}
                  onClick={() => navigate(item.to)}
                  chevron
                  isLast={idx === sec.items.length - 1}
                />
              );
            })}
          </section>
        </div>
      ))}
    </div>
  );
};
