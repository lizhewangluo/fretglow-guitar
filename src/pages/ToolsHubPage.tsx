import React, { useState } from 'react';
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
  Clapperboard,
  ChevronDown,
  Swords,
  AudioWaveform,
} from 'lucide-react';
import { useApp } from '../services/appState';
import { ALL_CHORDS } from '../data/chords';
import { THEORY_LESSONS } from '../data/theoryLessons';
import { CURRICULUM_LESSONS } from '../data/curriculum';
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
  const { lang, t, stats, openWordPkWithSso } = useApp();
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Strictly count only the 15 theory lessons (never mix the 42 curriculum lesson IDs)
  const theoryMasteredCount = THEORY_LESSONS.filter((l) =>
    stats.masteredLessons.includes(l.id)
  ).length;
  const curriculumMasteredCount = CURRICULUM_LESSONS.filter((l) =>
    stats.masteredLessons.includes(l.id)
  ).length;

  const essentialTools: ToolDef[] = [
    {
      to: '/tools/chords',
      icon: BookOpen,
      bg: 'linear-gradient(145deg, #FA2D48 0%, #FF5E7E 100%)',
      titleZh: '和弦速查',
      titleEn: 'Chord Finder',
      subZh: '点一下直接看手指按哪格、听真琴原声',
      subEn: 'Tap any chord to inspect fingers & audition',
      valueZh: `${ALL_CHORDS.length} 个`,
      valueEn: `${ALL_CHORDS.length}`,
    },
    {
      to: '/tools/checkup',
      icon: ShieldCheck,
      bg: 'linear-gradient(145deg, #34C759 0%, #10B981 100%)',
      titleZh: '吉他声音体检',
      titleEn: 'Guitar Checkup',
      subZh: '10 秒逐弦听诊，查出打品或哑音',
      subEn: '10s string check for buzz or dead notes',
    },
    {
      to: '/studio',
      icon: Clapperboard,
      bg: 'linear-gradient(145deg, #FA2D48 0%, #5856D6 100%)',
      titleZh: 'AI 名师白板讲题',
      titleEn: 'AI Step-by-Step Tutor',
      subZh: '拍作业题或吉他问题，分步图文拆解讲透',
      subEn: 'Clear step-by-step whiteboard & diagrams',
    },
  ];

  const helpfulTools: ToolDef[] = [
    {
      to: '/tools/circle',
      icon: Compass,
      bg: '#30B0C7',
      titleZh: '五度圈与变调夹换调',
      titleEn: 'Circle of 5ths & Capo',
      subZh: '夹几品变成什么调、配哪些顺阶和弦，一转即得',
      subEn: 'Instant capo fret & diatonic chord wheel',
    },
    {
      to: '/tools/sizing',
      icon: Ruler,
      bg: '#FF6B35',
      titleZh: '选琴尺寸 & 试听三琴',
      titleEn: 'Guitar Sizing & Voices',
      subZh: '按身高挑 30–41 寸吉他，对比民谣/古典/电吉他音色',
      subEn: 'Height size chart & acoustic/nylon/electric demo',
    },
    {
      to: '/training',
      icon: GraduationCap,
      bg: 'linear-gradient(135deg, #FA2D48 0%, #FF9500 100%)',
      titleZh: '零基础从头学 · 42 关系统教程',
      titleEn: 'Zero-to-Fluent 42-Lesson Course',
      subZh: '民谣四套课 + 电吉他实战，带 6 线 TAB 与实弹引擎',
      subEn: 'Guided acoustic & electric roadmap with live synth stage',
      valueZh: `${curriculumMasteredCount}/${CURRICULUM_LESSONS.length}`,
      valueEn: `${curriculumMasteredCount}/${CURRICULUM_LESSONS.length}`,
    },
    {
      to: '/tools/theory',
      icon: GraduationCap,
      bg: '#007AFF',
      titleZh: '5 分钟入门乐理',
      titleEn: 'Easy Music Theory',
      subZh: '边点边听懂音高、节拍与和弦构成',
      subEn: 'Playable bite-sized theory lessons',
      valueZh: `${theoryMasteredCount}/${THEORY_LESSONS.length}`,
      valueEn: `${theoryMasteredCount}/${THEORY_LESSONS.length}`,
    },
  ];

  const advancedTools: ToolDef[] = [
    {
      to: '/tools/fretboard',
      icon: Grid3X3,
      bg: '#AF52DE',
      titleZh: '查指板音名与反查和弦',
      titleEn: 'Fretboard Inspector',
      subZh: '点任意品格，实时反查音名、音程与和弦命名',
      subEn: 'Tap frets to identify notes, intervals & chords',
    },
    {
      to: '/tools/caged',
      icon: Layers,
      bg: '#5856D6',
      titleZh: '进阶：全指板 CAGED 指型',
      titleEn: 'CAGED System',
      subZh: '5 把位串联推导全指板和弦（含指法与横按）',
      subEn: 'Upper-neck 5-shape interlocking chord map',
    },
  ];

  const renderGroup = (items: ToolDef[]) => (
    <section className="ios-group overflow-hidden">
      {items.map((item, idx) => {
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
            isLast={idx === items.length - 1}
          />
        );
      })}
    </section>
  );

  return (
    <div className="space-y-5">
      <div className="pt-0.5">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-[var(--accent)]">
          {t('佳茵乐器 · 免费练琴套件', 'JIAYIN STUDIO · TOOLKIT')}
        </div>
        <h1 className="ios-large-title mt-0.5">{t('工具箱', 'Tools')}</h1>
        <p className="text-[13px] text-[var(--text-muted)] mt-1">
          {t('挑你现在要用的点进去，全部永久免费', 'Studio utilities for daily practice — always free')}
        </p>
      </div>

      {/* Apple Control-Center Style Featured 2-Card Instrument Hero Row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate('/tools/tuner')}
          className="rounded-[22px] p-4 text-left text-white relative overflow-hidden am-card-lift active:scale-[0.97]"
          style={{
            background: 'linear-gradient(145deg, #007AFF 0%, #0EA5E9 62%, #38BDF8 100%)',
            boxShadow: '0 12px 26px -8px rgba(0, 122, 255, 0.44), inset 0 1px 0 rgba(255,255,255,0.35)',
          }}
        >
          <Gauge className="pointer-events-none absolute -right-3 -bottom-3 w-24 h-24 text-white/15" />
          <div className="relative space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[13px] bg-white/20 backdrop-blur-md inline-flex items-center justify-center">
                <Gauge className="w-5 h-5 text-white" />
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                {t('最常用', 'TOP')}
              </span>
            </div>
            <div>
              <div className="text-[17px] font-extrabold tracking-tight">{t('调音器', 'Tuner')}</div>
              <div className="text-[11.5px] text-white/85 mt-0.5 leading-snug">
                {t('游标指针 · 拨弦秒准', 'Vernier gauge · Instant')}
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/tools/metronome')}
          className="rounded-[22px] p-4 text-left text-white relative overflow-hidden am-card-lift active:scale-[0.97]"
          style={{
            background: 'linear-gradient(145deg, #FF9500 0%, #FF6B35 62%, #FA2D48 100%)',
            boxShadow: '0 12px 26px -8px rgba(255, 107, 53, 0.44), inset 0 1px 0 rgba(255,255,255,0.35)',
          }}
        >
          <Activity className="pointer-events-none absolute -right-3 -bottom-3 w-24 h-24 text-white/15" />
          <div className="relative space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[13px] bg-white/20 backdrop-blur-md inline-flex items-center justify-center">
                <Activity className="w-5 h-5 text-white" />
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold font-readout">
                BPM
              </span>
            </div>
            <div>
              <div className="text-[17px] font-extrabold tracking-tight">{t('节拍器', 'Metronome')}</div>
              <div className="text-[11.5px] text-white/85 mt-0.5 leading-snug">
                {t('硬件时钟 · 连点测速', 'Web Audio · Tap BPM')}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Featured Full-Width Studio Card: AI Audio-to-TAB Transcriber */}
      <button
        type="button"
        data-testid="tools-transcribe-hero"
        onClick={() => navigate('/tools/transcribe')}
        className="w-full rounded-[22px] p-4 text-left text-white relative overflow-hidden am-card-lift active:scale-[0.985]"
        style={{
          background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 52%, #EC4899 100%)',
          boxShadow: '0 14px 28px -10px rgba(124, 58, 237, 0.48), inset 0 1px 0 rgba(255,255,255,0.32)',
        }}
      >
        <AudioWaveform className="pointer-events-none absolute -right-2 -bottom-2 w-28 h-28 text-white/15" />
        <div className="relative flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-[15px] bg-white/20 backdrop-blur-md inline-flex items-center justify-center shrink-0">
            <AudioWaveform className="w-6 h-6 text-white" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[17px] font-extrabold tracking-tight">
                {t('智能扒谱工作台', 'Guitar Transcriber')}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/25 text-[10px] font-extrabold tracking-wide">
                {t('新功能 · 免费', 'NEW · FREE')}
              </span>
            </div>
            <div className="text-[12px] text-white/90 mt-0.5 leading-snug">
              {t(
                '传歌 / 录音自动识和弦与六线谱 · 0.5× 变速不变调 · 低音根音滤波 · A-B 循环精扒',
                'Audio/Mic to Chords & 6-Line TAB · 0.5× pitch-locked slowdown · Bass Root EQ · A-B Loop'
              )}
            </div>
          </div>
        </div>
      </button>

      <div>
        <div className="ios-section-header">{t('练琴常用助手', 'PRACTICE ESSENTIALS')}</div>
        {renderGroup(essentialTools)}
      </div>

      <div>
        <div className="ios-section-header">{t('换调、选琴与入门乐理', 'CAPO, SIZING & BASICS')}</div>
        {renderGroup(helpfulTools)}
      </div>

      <div>
        <div className="ios-section-header">{t('佳茵公益 · 家有小学生可玩', 'KIDS LEARNING BONUS')}</div>
        <section className="ios-group overflow-hidden">
          <IosListRow
            icon={
              <IosSquircleIcon bg="#FF9500">
                <Swords className="w-[17px] h-[17px]" />
              </IosSquircleIcon>
            }
            title={t('《词海擂台》拍课本背单词 & 速算 PK', 'Word PK Arena · English & Math')}
            subtitle={t(
              '1–6 年级冀教/人教同步词库，拍课本 3 秒识词开战（支持客厅电视）',
              'Grades 1–6 vocab & math battles with photo OCR'
            )}
            value={t('免费', 'Free')}
            onClick={openWordPkWithSso}
            chevron
            isLast
          />
        </section>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full ios-group px-4 py-3 flex items-center justify-between text-[13.5px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]/50 transition"
        >
          <span>{t('进阶指板工具（指板反查 / CAGED）', 'Advanced Fretboard Tools')}</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>
        {showAdvanced && renderGroup(advancedTools)}
      </div>
    </div>
  );
};
