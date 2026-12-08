import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Mic, User, Bot } from 'lucide-react';
import { useApp } from '../services/appState';
import { getApiBase } from '../services/apiBase';
import { IosSheetGrabber, IosSquircleIcon } from './IosPrimitives';
import { Link } from 'react-router-dom';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionLink?: { to: string; label: string };
}

/**
 * Local Pedagogy Knowledge Engine (Works 100% offline in Android APK + supports optional remote LLM API)
 */
function buildLocalCoachReply(
  prompt: string,
  statsSummary: { sessions: number; checkups: number; mastered: number },
  lang: 'zh' | 'en'
): { text: string; actionLink?: { to: string; label: string } } {
  const q = prompt.toLowerCase();

  if (q.includes('打品') || q.includes('哑音') || q.includes('疼') || q.includes('buzz') || q.includes('mute')) {
    return {
      text:
        lang === 'zh'
          ? '90% 的打品和哑音都不是力气不够！直接套用 EP.12 好音色三字口诀：\n1️⃣ **靠品丝（2mm）**：指尖紧贴金属品丝后方 2mm，按压力度立省 60%；\n2️⃣ **立指尖（90° 拱桥）**：左手指甲修短至 ≤1mm，别让指腹碰闷下方空弦；\n3️⃣ **留虎口（O 型空隙）**：告别球棒式死握，大拇指轻托琴颈背后中线。\n\n建议现在就用「10 秒逐弦绿色体检」逐根拨响 C 和弦测一遍！'
          : '90% of buzz & muted strings come from placement, not finger strength:\n1) Land 2mm behind the metal fret wire (60% less force).\n2) Arch fingertips at 90° with nails ≤1mm.\n3) Leave an O-gap under the neck with thumb centered behind.\n\nTry our 10s Green String Checkup right now!',
      actionLink: { to: '/tools/checkup', label: lang === 'zh' ? '立即打开 10 秒逐弦体检 →' : 'Open 10s Checkup →' },
    };
  }

  if (q.includes('横按') || q.includes('f和弦') || q.includes('f ') || q.includes('bm') || q.includes('barre')) {
    return {
      text:
        lang === 'zh'
          ? '攻克 F 大横按千万别靠虎口死掐！用 EP.10 杠杆省力三步：\n1️⃣ **食指贴品丝 2mm**；\n2️⃣ **食指微向外旋 15°**，用偏硬的外侧骨边压弦，避开肉软的关节缝；\n3️⃣ **借右手臂自然回拉与左臂下坠力**形成杠杆。\n\n前 3 天过渡可直接用免横按的 **Fmaj7** 或 **F/C** 弹完曲子，每天练 2 分钟「大横按和弦」专项即可丝滑通关！'
          : 'Don’t pinch your thumb! Roll your index finger 15° onto its firmer outer bony edge 2mm behind fret 1, and let your arm weight pull gently back. Use Fmaj7 while building endurance!',
      actionLink: { to: '/training?drill=barre-chords-loop', label: lang === 'zh' ? '去练大横按省力循环 →' : 'Open Barre Drill →' },
    };
  }

  if (q.includes('换和弦') || q.includes('卡顿') || q.includes('慢') || q.includes('switch')) {
    return {
      text:
        lang === 'zh'
          ? '换和弦卡顿的唯一根源是“每次都把手指全抬起来从零重建”！\n试试 EP.07 **锚点手指法**：\n• **C ↔ Am**：锁死食指与中指不动，只挪无名指 1 根手指！\n• **G ↔ D**：锁死无名指在 2 弦 3 品当旋转轴心！\n• **练法**：开 60 BPM 慢速，养成「空中提前成型，同时落弦」的习惯，3 天速度翻倍。'
          : 'Stop lifting every finger! Anchor shared fingers (index & middle between C and Am; ring finger on 2nd string fret 3 between G and D) and pre-shape chords mid-air at 60 BPM.',
      actionLink: { to: '/training?drill=open-chords-loop', label: lang === 'zh' ? '开始开放和弦锚点循环 →' : 'Start Anchor Chord Loop →' },
    };
  }

  if (q.includes('孩子') || q.includes('少儿') || q.includes('选琴') || q.includes('几寸') || q.includes('买') || q.includes('size')) {
    return {
      text:
        lang === 'zh'
          ? '给孩子选第一把吉他最忌讳“买大一号多用几年”！按身高选最科学：\n• 115cm 以下 → **30 寸（优先尼龙弦古典护手）**\n• 115–130cm → **34 寸**\n• 130–148cm → **36 寸**\n• 148–160cm → **38/39 寸**\n• 160cm 以上 → **40/41 寸**\n\n另外一定用 1 元硬币检验 12 品弦距（约 2.5mm 最舒适）。点下方直接测尺码与三琴真声对比！'
          : 'Match guitar size to player height (30" under 115cm, 34" for 115–130cm, 36" for 130–148cm, 38–39" for 148–160cm, 40–41" above 160cm) and verify ~2.5mm action at fret 12.',
      actionLink: { to: '/tools/sizing', label: lang === 'zh' ? '打开身高选琴标尺 & 三琴试听 →' : 'Open Sizing & 3-Guitar Guide →' },
    };
  }

  if (q.includes('即兴') || q.includes('solo') || q.includes('五声') || q.includes('音阶') || q.includes('scale')) {
    return {
      text:
        lang === 'zh'
          ? '零基础 5 分钟也能弹即兴 SOLO！秘诀就是 EP.13 **「删 4 删 7 · 五声音阶 5 颗魔法音」**：\n背住 Am 五声 1 号方块口诀（从 5 品开始）：**1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4**，打开我们的布鲁斯/流行伴奏轨，只按发光圆点随便弹都不会跑调，句尾落回红色根音 A 就超像大师！'
          : 'Solo in 5 minutes with the A Minor Pentatonic 5 magic notes (Box 1 at fret 5: 1-4 / 1-3 / 1-3 / 1-3 / 1-4 / 1-4). Start our Blues backing track and resolve phrases on the red root dots!',
      actionLink: { to: '/training?drill=scale-improv', label: lang === 'zh' ? '立刻打开伴奏即兴指板 →' : 'Launch Scale Improv →' },
    };
  }

  if (q.includes('变调夹') || q.includes('capo') || q.includes('换调') || q.includes('转调')) {
    return {
      text:
        lang === 'zh'
          ? 'EP.06 极简口诀：**只背 C 调和 G 调两套开放指型，配一根变调夹就能 100% 通吃全部 12 个调！**\n每往右夹 1 品整把琴升 1 个半音（比如难按的降 B 调 = 变调夹夹 3 品弹 G 调指型）。直接用我们的「变调夹半音时钟」一秒查好！'
          : 'Master ONLY C and G open chord families + a Capo to play effortlessly in all 12 keys (e.g., Key of Bb = Capo 3 + G shapes). Try our interactive Capo Clock!',
      actionLink: { to: '/tools/circle', label: lang === 'zh' ? '打开五度圈 & 变调夹时钟 →' : 'Open Capo Clock →' },
    };
  }

  if (q.includes('计划') || q.includes('每天') || q.includes('怎么练') || q.includes('plan')) {
    return {
      text:
        lang === 'zh'
          ? `根据你本周已完成的记录（已练习 ${statsSummary.sessions} 次、绿色体检通关 ${statsSummary.checkups} 次、掌握 ${statsSummary.mastered}/15 节乐理），我为你推荐最高效的 **「15 分钟科学练琴法」**：\n• **第 1–3 分钟**：做 1 遍「10 秒逐弦绿色体检」+ 半音阶爬格子热身；\n• **第 4–9 分钟**：在训练营练 1 项「锚点换和弦」或「民谣扫弦」；\n• **第 10–15 分钟**：打开《卡农》或《送别》开启自适应流速完整弹 2 遍，最后一键存今日打卡战报！`
          : `Based on your stats (${statsSummary.sessions} sessions, ${statsSummary.checkups} checkups, ${statsSummary.mastered}/15 theory lessons), try the 15-Minute Loop:\n• 3 min: 10s Checkup + Chromatic Warmup\n• 6 min: Anchor Switches or Folk Strumming\n• 6 min: Play Canon with Adaptive Tempo & save your Daily Card!`,
      actionLink: { to: '/practice/canon-c', label: lang === 'zh' ? '直接进入《卡农》跟弹 →' : 'Jump into Canon Practice →' },
    };
  }

  return {
    text:
      lang === 'zh'
        ? `收到你的问题「${prompt}」！结合你本周的练习数据（已完成 ${statsSummary.sessions} 次训练、${statsSummary.mastered}/15 节乐理），你可以直接问我具体痛点，比如：\n• “按 C 和弦 1 弦总哑音/打品怎么办？”\n• “F 大横按怎么省力按响？”\n• “换和弦老是卡顿怎么练？”\n• “给 8 岁孩子选几寸吉他？”\n• “怎么用 5 颗魔法音即兴 SOLO？”`
        : `Got it! Ask me any concrete guitar challenge — like fixing fret buzz, painless F barre chords, faster chord switches, sizing a guitar for kids, or 15-minute practice plans!`,
  };
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold">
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
      text: '你好！我是 **光音 · AI 吉他陪练** 🎸\n不管你是按和弦打品、大横按按不响、换和弦卡顿，还是家长帮孩子选琴与安排每日 15 分钟练琴计划，随时直接问我！',
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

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
    if (!clean || thinking) return;
    setInput('');
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);

    // Try Cloudflare Pages Function /api/coach (same-origin on web, https://app.031988.xyz on iOS/Android), with automatic offline fallback
    const apiBase = getApiBase();
    const remoteUrl = (import.meta.env.VITE_AI_COACH_API_URL as string | undefined) || `${apiBase}/api/coach`;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 20_000) : null;
      const authTok = (() => {
        try { return (localStorage.getItem('jiayin_unified_token_v1') || '').trim(); } catch { return ''; }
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
      // Gracefully fall back to built-in offline pedagogy engine
    }

    window.setTimeout(() => {
      const reply = buildLocalCoachReply(
        clean,
        {
          sessions: stats.sessionsThisWeek,
          checkups: stats.checkupsPassed,
          mastered: stats.masteredLessons.length,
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
      void sendMessage(coachPrefill);
      clearCoachPrefill();
    }
  }, [coachOpen, coachPrefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  if (!coachOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top" onClick={closeCoach}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md h-[88dvh] sm:h-[82dvh] rounded-t-[24px] sm:rounded-[22px] bg-[var(--bg-card)] border-t sm:border border-[var(--border-subtle)] flex flex-col shadow-2xl overflow-hidden"
      >
        <IosSheetGrabber />
        {/* Native iOS Sheet Header */}
        <div className="px-4 pt-1 pb-3 border-b border-[var(--ios-separator)] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <IosSquircleIcon bg="linear-gradient(145deg, #FA2D48 0%, #FF9500 100%)">
              <Sparkles className="w-4 h-4" />
            </IosSquircleIcon>
            <div className="min-w-0">
              <div className="font-semibold text-[16px] text-[var(--text-primary)] truncate">
                {t('光音 · AI 吉他陪练', 'FretGlow AI Coach')}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {t(`当前页面：${coachHint.page}`, `Context: ${coachHint.page}`)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCoach}
            className="text-[15px] font-semibold text-[var(--accent)] px-2 py-1 active:opacity-50 shrink-0"
          >
            {t('完成', 'Done')}
          </button>
        </div>

        {/* Quick jump to AI Dynamic Board Lesson Studio */}
        <div className="px-4 py-2 bg-[var(--accent-soft)]/70 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-semibold text-[var(--text-primary)] truncate">
            🎬 拍照生成语音板书动画（吉他识谱 + 数理化作业）
          </span>
          <Link
            to="/studio"
            onClick={closeCoach}
            className="font-bold text-[var(--accent)] shrink-0 underline"
          >
            打开讲题室
          </Link>
        </div>

        {/* Personalized Data Hint */}
        {!user.loggedIn && (
          <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-[11px] font-semibold text-amber-800 dark:text-amber-200 flex items-center justify-between">
            <span>💡 {t('登录后 AI 可跨设备读取你的长期练琴轨迹', 'Log in so AI can sync your long-term practice data')}</span>
            <Link to="/auth" onClick={closeCoach} className="font-extrabold underline ml-2 shrink-0">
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
                className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-[var(--accent)] text-white rounded-br-sm'
                    : 'bg-[var(--bg-soft)] text-[var(--text-primary)] rounded-bl-sm'
                }`}
              >
                {renderFormattedText(m.text)}
                {m.actionLink && (
                  <Link
                    to={m.actionLink.to}
                    onClick={closeCoach}
                    className="mt-2 inline-block px-3 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-extrabold"
                  >
                    {m.actionLink.label}
                  </Link>
                )}
              </div>
              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}
          {thinking && (
            <div className="text-xs text-[var(--text-muted)] pl-9 animate-pulse">
              {t('光音教练正在思考…', 'Thinking...')}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* 4 Starter Prompts */}
        <div className="px-4 py-2 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-soft)]/50">
          {starters.map((s) => (
            <button
              key={s}
              onClick={() => void sendMessage(s)}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {s}
            </button>
          ))}
        </div>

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
            placeholder={t('输入你的练琴问题，例如：F 和弦按不响…', 'Ask any guitar question...')}
            className="flex-1 px-3.5 py-2.5 rounded-2xl bg-[var(--bg-soft)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
          />
          <button
            type="button"
            onClick={() => setInput(t('按 C 和弦 1 弦老是哑音怎么办？', 'My 1st string buzzes on C chord'))}
            className="p-2.5 rounded-full bg-[var(--bg-soft)] text-[var(--text-secondary)]"
            title={t('快捷语音输入示范', 'Voice prompt shortcut')}
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="submit"
            className="p-2.5 rounded-full bg-[var(--accent)] text-white shadow-sm hover:opacity-95"
            aria-label="发送"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
};
