import React, { useEffect, useRef, useState } from 'react';
import { Send, Headphones, User, Bot, Clapperboard, Info } from 'lucide-react';
import { useApp } from '../services/appState';
import { THEORY_LESSONS } from '../data/theoryLessons';
import { requestGuestAuth } from '../services/guestTrial';
import { getApiBase } from '../services/apiBase';
import { IosSheetGrabber, IosSquircleIcon } from './IosPrimitives';
import { Link } from 'react-router-dom';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionLink?: { to: string; label: string };
}

function buildLocalCoachReply(
  prompt: string,
  statsSummary: { sessions: number; checkups: number; theoryMastered: number },
  lang: 'zh' | 'en'
): { text: string; actionLink?: { to: string; label: string } } {
  const q = prompt.toLowerCase();

  if (q.includes('打品') || q.includes('哑音') || q.includes('疼') || q.includes('buzz') || q.includes('mute')) {
    return {
      text:
        lang === 'zh'
          ? '大多数打品和哑音都来自按弦位置，而不是手劲不够。直接套用 EP.12 好音色三字口诀：\n1. **靠品丝（2mm）**：指尖紧贴金属品丝后方 2mm，按压力度可省约 60%；\n2. **立指尖（90° 拱桥）**：左手指甲修短至 ≤1mm，避免指腹碰闷下方空弦；\n3. **留虎口（O 型空隙）**：大拇指轻托琴颈背后中线，不死握琴颈。\n\n建议现在就打开「10 秒逐弦声音体检」逐根测试 C 和弦。'
          : '90% of buzz & muted strings come from placement, not finger strength:\n1) Land 2mm behind the metal fret wire (60% less force).\n2) Arch fingertips at 90° with nails ≤1mm.\n3) Leave an O-gap under the neck with thumb centered behind.\n\nTry the 10s String Checkup right now.',
      actionLink: { to: '/tools/checkup', label: lang === 'zh' ? '打开 10 秒逐弦体检 →' : 'Open 10s Checkup →' },
    };
  }

  if (q.includes('横按') || q.includes('f和弦') || q.includes('f ') || q.includes('bm') || q.includes('barre')) {
    return {
      text:
        lang === 'zh'
          ? '攻克 F 大横按不要靠虎口死掐，试试 EP.10 杠杆省力三步：\n1. **食指贴品丝 2mm**；\n2. **食指微向外旋 15°**，用偏硬的外侧骨边压弦，避开柔软的关节缝；\n3. **借右手臂自然回拉与左臂下坠力**形成杠杆。\n\n前 3 天过渡可直接用免横按的 **Fmaj7** 弹完曲子，每天练 2 分钟「大横按循环」专项即可逐步通关。'
          : 'Roll your index finger 15° onto its firmer outer bony edge 2mm behind fret 1 and let arm weight pull gently back. Use Fmaj7 while building endurance.',
      actionLink: { to: '/training?drill=barre-chords-loop', label: lang === 'zh' ? '去练大横按循环 →' : 'Open Barre Drill →' },
    };
  }

  if (q.includes('换和弦') || q.includes('卡顿') || q.includes('慢') || q.includes('switch')) {
    return {
      text:
        lang === 'zh'
          ? '换和弦卡顿的根源往往是每次把手指全抬起来重建。试试 EP.07 **锚点手指法**：\n• **C ↔ Am**：锁死食指与中指不动，只移动无名指 1 根手指；\n• **G ↔ D**：锁死无名指在 2 弦 3 品作为旋转轴心；\n• **练法**：开 60 BPM 慢速，养成「空中提前成型，同时落弦」的习惯。'
          : 'Anchor shared fingers (index & middle between C and Am; ring finger on 2nd string fret 3 between G and D) and pre-shape chords mid-air at 60 BPM.',
      actionLink: { to: '/training?drill=open-chords-loop', label: lang === 'zh' ? '开始开放和弦循环 →' : 'Start Anchor Chord Loop →' },
    };
  }

  if (q.includes('孩子') || q.includes('少儿') || q.includes('选琴') || q.includes('几寸') || q.includes('买') || q.includes('size')) {
    return {
      text:
        lang === 'zh'
          ? '给孩子选第一把吉他建议按身高科学匹配：\n• 115cm 以下 → **30 寸（优先尼龙弦古典护手）**\n• 115–130cm → **34 寸**\n• 130–148cm → **36 寸**\n• 148–160cm → **38/39 寸**\n• 160cm 以上 → **40/41 寸**\n\n同时建议检查 12 品弦距（约 2.5mm 最舒适）。点击下方可直接测尺码并试听三琴音色对比。'
          : 'Match guitar size to height (30" under 115cm, 34" for 115–130cm, 36" for 130–148cm, 38–39" for 148–160cm, 40–41" above 160cm) and verify ~2.5mm action at fret 12.',
      actionLink: { to: '/tools/sizing', label: lang === 'zh' ? '打开身高选琴标尺 →' : 'Open Sizing Guide →' },
    };
  }

  if (q.includes('即兴') || q.includes('solo') || q.includes('五声') || q.includes('音阶') || q.includes('scale')) {
    return {
      text:
        lang === 'zh'
          ? '零基础 5 分钟也能开始即兴 SOLO：使用 EP.13 **「删 4 删 7 · 五声音阶 5 颗安全音」**。\n记住 Am 五声 1 号方块（从 5 品开始）：**1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4**，打开布鲁斯或流行伴奏轨，按高亮圆点即兴弹奏并落回红色根音 A 即可。'
          : 'Solo in 5 minutes with A Minor Pentatonic Box 1 at fret 5 (1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4). Start the backing track and resolve phrases on the red root dots.',
      actionLink: { to: '/training?drill=scale-improv', label: lang === 'zh' ? '打开伴奏即兴指板 →' : 'Launch Scale Improv →' },
    };
  }

  if (q.includes('变调夹') || q.includes('capo') || q.includes('换调') || q.includes('转调')) {
    return {
      text:
        lang === 'zh'
          ? 'EP.06 极简口诀：**熟练掌握 C 调与 G 调两套开放指型，配合变调夹即可通吃全部 12 个调。**\n每往右夹 1 品整体升高 1 个半音（例如降 B 调 = 变调夹夹 3 品弹 G 调指型）。'
          : 'Master C and G open chord families + a Capo to play effortlessly in all 12 keys (e.g., Bb = Capo 3 + G shapes).',
      actionLink: { to: '/tools/circle', label: lang === 'zh' ? '打开五度圈与变调夹时钟 →' : 'Open Capo Clock →' },
    };
  }

  if (q.includes('计划') || q.includes('每天') || q.includes('怎么练') || q.includes('plan')) {
    return {
      text:
        lang === 'zh'
          ? `结合你本周的数据（已完成 ${statsSummary.sessions} 次训练、声音体检通关 ${statsSummary.checkups} 次、掌握 ${statsSummary.theoryMastered}/${THEORY_LESSONS.length} 节乐理），推荐 **15 分钟结构化练琴法**：\n• **第 1–3 分钟**：10 秒逐弦声音体检 + 半音阶爬格子热身；\n• **第 4–9 分钟**：训练营练 1 项「开放和弦切换」或「民谣扫弦」；\n• **第 10–15 分钟**：打开《卡农》或目标曲谱跟弹 2 遍并保存打卡战报。`
          : `Based on your stats (${statsSummary.sessions} sessions, ${statsSummary.checkups} checkups, ${statsSummary.theoryMastered}/${THEORY_LESSONS.length} theory lessons), try the 15-Minute Loop:\n• 3 min: 10s Checkup + Chromatic Warmup\n• 6 min: Anchor Switches or Folk Strumming\n• 6 min: Play Canon along with the TAB playhead.`,
      actionLink: { to: '/practice/canon-c', label: lang === 'zh' ? '进入《卡农》跟弹 →' : 'Jump into Canon →' },
    };
  }

  return {
    text:
      lang === 'zh'
        ? `收到你的问题「${prompt}」。结合你当前进度（本周 ${statsSummary.sessions} 次练习、已掌握 ${statsSummary.theoryMastered}/${THEORY_LESSONS.length} 节入门乐理），你可以直接问我具体痛点，例如：\n• 按 C 和弦 1 弦总哑音或打品怎么办？\n• F 大横按如何省力按响？\n• 换和弦卡顿怎么练？\n• 给 8 岁孩子选几寸吉他？`
        : `Got it. Ask me any concrete guitar challenge — fret buzz, painless F barre chords, faster chord switches, sizing a guitar, or 15-minute practice plans.`,
  };
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const AICoachDrawer: React.FC = () => {
  const {
    lang,
    t,
    user,
    stats,
    coachOpen,
    closeCoach,
    coachHint,
    coachPrefill,
    clearCoachPrefill,
  } = useApp();

  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: '你好，我是 **光音 · AI 吉他陪练**。\n无论是按和弦打品、大横按按不响、换和弦卡顿，还是选琴尺寸与每日 15 分钟练琴计划，随时直接提问。',
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const theoryMasteredCount = THEORY_LESSONS.filter((l) =>
    stats.masteredLessons.includes(l.id)
  ).length;

  useEffect(() => {
    if (!coachOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCoach();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [coachOpen, closeCoach]);

  const starters =
    lang === 'zh'
      ? [
          '按 C 和弦总打品、1 弦哑音怎么办？',
          'F 大横按怎么省力不手疼？',
          '帮我制定每天 15 分钟练琴计划',
          '孩子学琴怎么选尺码和琴型？',
        ]
      : [
          'How do I fix fret buzz & muted string 1?',
          'How to press F barre chord without pain?',
          'Build me a 15-minute daily practice plan',
          'How do I solo with the 5 magic pentatonic notes?',
        ];

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!user.loggedIn) {
      if (clean && !input) setInput(clean);
      requestGuestAuth('10 秒免费 QQ 邮箱注册后，即可随时向 AI 吉他教练提问并云端保存练琴记录。');
      return;
    }
    if (!clean || thinking) return;
    setInput('');
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);

    const apiBase = getApiBase();
    const remoteUrl = (import.meta.env.VITE_AI_COACH_API_URL as string | undefined) || `${apiBase}/api/coach`;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 20_000) : null;
      const authTok = (() => {
        try {
          return (localStorage.getItem('jiayin_unified_token_v1') || '').trim();
        } catch {
          return '';
        }
      })();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authTok) headers.Authorization = `Bearer ${authTok}`;
      const res = await fetch(remoteUrl, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ prompt: clean, lang, context: coachHint, stats }),
        signal: controller?.signal,
      }).finally(() => {
        if (timer !== null) window.clearTimeout(timer);
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; reply?: string };
        if (data.ok && data.reply) {
          setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', text: data.reply! }]);
          setThinking(false);
          return;
        }
      }
    } catch {
      /* gracefully fall back to offline pedagogy engine */
    }

    window.setTimeout(() => {
      const reply = buildLocalCoachReply(
        clean,
        {
          sessions: stats.sessionsThisWeek,
          checkups: stats.checkupsPassed,
          theoryMastered: theoryMasteredCount,
        },
        lang
      );
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply.text, actionLink: reply.actionLink },
      ]);
      setThinking(false);
    }, 320);
  };

  useEffect(() => {
    if (coachOpen && coachPrefill) {
      if (user.loggedIn) {
        void sendMessage(coachPrefill);
        clearCoachPrefill();
      } else {
        setInput(coachPrefill);
      }
    }
  }, [coachOpen, coachPrefill, user.loggedIn]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  if (!coachOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-coach-title"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top"
      onClick={closeCoach}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md lg:max-w-lg h-[90dvh] sm:h-[84dvh] max-h-[94dvh] rounded-t-[24px] sm:rounded-[20px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] flex flex-col shadow-2xl overflow-hidden"
      >
        <IosSheetGrabber />
        <div className="px-4 pt-1 pb-3 border-b border-[var(--ios-separator)] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <IosSquircleIcon bg="#E5253E">
              <Headphones className="w-4 h-4" />
            </IosSquircleIcon>
            <div className="min-w-0">
              <h2
                id="ai-coach-title"
                className="font-semibold text-[16px] text-[var(--text-primary)] truncate"
              >
                {t('光音 · AI 吉他陪练', 'FretGlow AI Coach')}
              </h2>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {t('佳茵乐器 · 实时吉他答疑与练琴规划', 'Jiayin Music · Interactive Guitar Coach')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCoach}
            className="text-[14.5px] font-semibold text-[var(--accent)] px-2 py-1 active:opacity-50 shrink-0"
          >
            {t('关闭', 'Close')}
          </button>
        </div>

        {/* Quick jump to AI Dynamic Board Lesson Studio */}
        <div className="px-4 py-2 bg-[var(--bg-soft)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-medium text-[var(--text-secondary)] truncate inline-flex items-center gap-1.5">
            <Clapperboard className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="truncate">AI 分步白板讲题（吉他难点 + 作业板书）</span>
          </span>
          <Link
            to="/studio"
            onClick={closeCoach}
            className="font-semibold text-[var(--accent)] shrink-0 hover:underline"
          >
            打开讲题室
          </Link>
        </div>

        {!user.loggedIn && (
          <div className="px-4 py-2 bg-[var(--color-warn-soft)] border-b border-[var(--color-warn)]/20 text-[11.5px] font-medium text-[var(--color-warn)] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {t('登录后 AI 可跨设备读取你的长期练琴轨迹', 'Log in so AI syncs your practice history')}
              </span>
            </span>
            <Link to="/auth" onClick={closeCoach} className="font-bold underline shrink-0">
              {t('去登录', 'Log in')}
            </Link>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-[16px] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[var(--accent)] text-white rounded-br-[4px]'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] rounded-bl-[4px]'
                }`}
              >
                {renderFormattedText(m.text)}
                {m.actionLink && (
                  <Link
                    to={m.actionLink.to}
                    onClick={closeCoach}
                    className="mt-2 inline-block px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-[12px] font-semibold"
                  >
                    {m.actionLink.label}
                  </Link>
                )}
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-[var(--text-primary)] text-[var(--bg-page)] flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
          {thinking && (
            <div className="text-[12px] text-[var(--text-muted)] pl-9 animate-pulse">
              {t('光音教练正在思考…', 'Thinking…')}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Starter Prompts — Shown cleanly before conversation starts so 375px chat viewport stays spacious */}
        {messages.length <= 1 && (
          <div className="px-4 py-2.5 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-soft)]/50">
            {starters.map((s) => (
              <button
                key={s}
                type="button"
                disabled={thinking}
                onClick={() => void sendMessage(s)}
                className="text-[11.5px] font-medium px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-[var(--border-subtle)] flex items-center gap-2 safe-bottom"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('问练琴问题，例如：F 和弦按不响…', 'Ask any guitar question…')}
            className="flex-1 min-w-0 h-10 px-3.5 ios-search-field text-[14px]"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className="w-10 h-10 rounded-full bg-[var(--accent)] text-white inline-flex items-center justify-center shrink-0 disabled:opacity-45 active:scale-95 transition"
            aria-label={t('发送', 'Send')}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};
