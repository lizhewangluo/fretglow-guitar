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
      to: '/tools/tuner',
      icon: Gauge,
      bg: '#E5253E',
      titleZh: '调音器',
      titleEn: 'Tuner',
      subZh: '打开麦克风拨弦，看游标刻度秒把吉他调准',
      subEn: 'Pluck any string with vernier gauge precision',
      valueZh: '常用',
      valueEn: 'Top',
    },
    {
      to: '/tools/metronome',
      icon: Activity,
      bg: '#27272A',
      titleZh: '节拍器',
      titleEn: 'Metronome',
      subZh: 'Web Audio 硬件时钟稳节奏，支持连点测歌速与反拍',
      subEn: 'Hardware-clock tempo, tap BPM & backbeat',
    },
    {
      to: '/tools/chords',
      icon: BookOpen,
      bg: '#27272A',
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
      bg: '#15803D',
      titleZh: '吉他声音体检',
      titleEn: 'Guitar Checkup',
      subZh: '10 秒逐弦听诊，查出打品或哑音',
      subEn: '10s string check for buzz or dead notes',
    },
    {
      to: '/studio',
      icon: Clapperboard,
      bg: '#18181B',
      titleZh: 'AI 白板讲题',
      titleEn: 'AI Step-by-Step Tutor',
      subZh: '拍作业题或吉他问题，分步图文拆解讲透',
      subEn: 'Clear step-by-step whiteboard & diagrams',
    },
  ];

  const helpfulTools: ToolDef[] = [
    {
      to: '/tools/circle',
      icon: Compass,
      bg: '#3F3F46',
      titleZh: '五度圈与变调夹换调',
      titleEn: 'Circle of 5ths & Capo',
      subZh: '夹几品变成什么调、配哪些顺阶和弦，一转即得',
      subEn: 'Instant capo fret & diatonic chord wheel',
    },
    {
      to: '/tools/sizing',
      icon: Ruler,
      bg: '#3F3F46',
      titleZh: '选琴尺寸 & 试听三琴',
      titleEn: 'Guitar Sizing & Voices',
      subZh: '按身高挑 30–41 寸吉他，对比民谣/古典/电吉他音色',
      subEn: 'Height size chart & acoustic/nylon/electric demo',
    },
    {
      to: '/training',
      icon: GraduationCap,
      bg: '#E5253E',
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
      bg: '#3F3F46',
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
      bg: '#27272A',
      titleZh: '查指板音名与反查和弦',
      titleEn: 'Fretboard Inspector',
      subZh: '点任意品格，实时反查音名、音程与和弦命名',
      subEn: 'Tap frets to identify notes, intervals & chords',
    },
    {
      to: '/tools/caged',
      icon: Layers,
      bg: '#27272A',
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
        <h1 className="ios-large-title">{t('工具箱', 'Tools')}</h1>
        <p className="text-[13.5px] text-[var(--text-muted)] mt-1">
          {t('挑你现在要用的点进去，全部永久免费', 'Studio utilities for daily practice — always free')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <div>
          <div className="ios-section-header">{t('每天练琴必用', 'EVERYDAY ESSENTIALS')}</div>
          {renderGroup(essentialTools)}
        </div>

        <div>
          <div className="ios-section-header">{t('换调、选琴与入门乐理', 'CAPO, SIZING & BASICS')}</div>
          {renderGroup(helpfulTools)}
        </div>
      </div>

      <div>
        <div className="ios-section-header">{t('佳茵公益 · 家有小学生可玩', 'KIDS LEARNING BONUS')}</div>
        <section className="ios-group overflow-hidden">
          <IosListRow
            icon={
              <IosSquircleIcon bg="#B45309">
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
