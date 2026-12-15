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

  const essentialTools: ToolDef[] = [
    {
      to: '/tools/tuner',
      icon: Gauge,
      bg: '#007AFF',
      titleZh: '调音器',
      titleEn: 'Tuner',
      subZh: '打开麦克风拨弦，看指针秒把吉他调准',
      subEn: 'Pluck any string to tune in seconds',
      valueZh: '最常用',
      valueEn: 'Top',
    },
    {
      to: '/tools/metronome',
      icon: Activity,
      bg: '#FF9500',
      titleZh: '节拍器',
      titleEn: 'Metronome',
      subZh: '选慢速/流行速度稳节奏，支持点屏幕测歌速',
      subEn: 'Steady tempo + tap to find song BPM',
    },
    {
      to: '/tools/chords',
      icon: BookOpen,
      bg: '#FA2D48',
      titleZh: '和弦速查',
      titleEn: 'Chord Finder',
      subZh: '点一下直接看手指按哪格、听真琴原声',
      subEn: 'Tap any chord to see fingers & hear it',
      valueZh: `${ALL_CHORDS.length} 个`,
      valueEn: `${ALL_CHORDS.length}`,
    },
    {
      to: '/tools/checkup',
      icon: ShieldCheck,
      bg: '#34C759',
      titleZh: '吉他声音体检',
      titleEn: 'Guitar Checkup',
      subZh: '10 秒逐弦听诊，查出是不是打品或哑音',
      subEn: '10s string check for buzz or dead notes',
    },
    {
      to: '/studio',
      icon: Clapperboard,
      bg: 'linear-gradient(135deg, #FA2D48 0%, #5856D6 100%)',
      titleZh: 'AI 名师白板讲题',
      titleEn: 'AI Step-by-Step Tutor',
      subZh: '拍作业题或吉他问题，1-2-3-4 步大白话+图解讲透',
      subEn: 'Clear step-by-step whiteboard & diagrams',
    },
  ];

  const helpfulTools: ToolDef[] = [
    {
      to: '/tools/circle',
      icon: Compass,
      bg: '#30B0C7',
      titleZh: '变调夹换调计算',
      titleEn: 'Capo & Key',
      subZh: '夹几品变成什么调、配哪些和弦，一转就懂',
      subEn: 'Instant capo fret & matching chords',
    },
    {
      to: '/tools/sizing',
      icon: Ruler,
      bg: '#FF6B35',
      titleZh: '选琴尺寸 & 试听三琴',
      titleEn: 'Guitar Sizing',
      subZh: '按身高挑 36–41 寸吉他，对比民谣/古典/电吉他音色',
      subEn: 'Height size chart & acoustic/nylon/electric demo',
    },
    {
      to: '/training',
      icon: GraduationCap,
      bg: 'linear-gradient(135deg, #FA2D48 0%, #FF9500 100%)',
      titleZh: '零基础从头学 · 42 关系统教程',
      titleEn: 'Zero-to-Fluent 42-Lesson Course',
      subZh: '民谣四套课 + 电吉他实战，带亮灯指板/分解/扫弦/Funk 跟练台',
      subEn: 'Guided acoustic & electric roadmap with 4-mode live synth stage',
      valueZh: '42 关',
      valueEn: '42',
    },
    {
      to: '/tools/theory',
      icon: GraduationCap,
      bg: '#007AFF',
      titleZh: '5 分钟入门乐理',
      titleEn: 'Easy Music Theory',
      subZh: '边点边听懂音高、节拍与和弦怎么来的',
      subEn: 'Playable bite-sized theory lessons',
      valueZh: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
      valueEn: `${stats.masteredLessons.length}/${THEORY_LESSONS.length}`,
    },
  ];

  const advancedTools: ToolDef[] = [
    {
      to: '/tools/fretboard',
      icon: Grid3X3,
      bg: '#AF52DE',
      titleZh: '查指板音名与反查和弦',
      titleEn: 'Fretboard Inspector',
      subZh: '点任意品格，马上告诉你是什么音、组成什么和弦',
      subEn: 'Tap frets to identify notes & chords',
    },
    {
      to: '/tools/caged',
      icon: Layers,
      bg: '#5856D6',
      titleZh: '进阶：全指板 CAGED 指型',
      titleEn: 'CAGED System',
      subZh: '高把位和弦推导（有一定基础后再看）',
      subEn: 'Upper-neck chord shapes (intermediate)',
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
        <p className="text-[14px] text-[var(--text-muted)] mt-1">
          {t('挑你现在要用的点进去，全部永久免费', 'Pick what you need right now — always free')}
        </p>
      </div>

      <div>
        <div className="ios-section-header">{t('⭐ 每天练琴必用', 'EVERYDAY ESSENTIALS')}</div>
        {renderGroup(essentialTools)}
      </div>

      <div>
        <div className="ios-section-header">{t('🎸 换调、选琴与入门乐理', 'CAPO, SIZING & BASICS')}</div>
        {renderGroup(helpfulTools)}
      </div>

      <div>
        <div className="ios-section-header">{t('🎯 佳茵公益 · 家有小学生必玩', 'KIDS LEARNING BONUS')}</div>
        <section className="ios-group overflow-hidden">
          <IosListRow
            icon={
              <IosSquircleIcon bg="linear-gradient(135deg, #FF9500 0%, #FF3B30 100%)">
                <Swords className="w-[17px] h-[17px]" />
              </IosSquircleIcon>
            }
            title={t('《词海擂台》拍课本背单词 & 速算 PK', 'Word PK Arena · English & Math')}
            subtitle={t(
              '1–6 年级冀教/人教同步词库，拍课本 3 秒识词开战（支持客厅电视）',
              'Grades 1–6 vocab & math battles with photo OCR',
            )}
            value={t('免费玩', 'Free')}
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
          className="w-full ios-group px-4 py-3 flex items-center justify-between text-[14px] font-semibold text-[var(--text-secondary)] active:bg-[var(--ios-fill)]"
        >
          <span>{t('进阶指板工具（给老手准备）', 'Advanced Fretboard Tools')}</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>
        {showAdvanced && renderGroup(advancedTools)}
      </div>
    </div>
  );
};
