#!/usr/bin/env python3
"""
Render 3 circular-safe 1080x1080 Douyin Avatars + 1 1125x633 Douyin Profile Banner
tailored for Lincheng County (临城县) local music & study traffic.
"""

from __future__ import annotations

from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "out" / "douyin"
ARTIFACT_DIR = Path(
    r"C:\Users\黑马\.gemini\antigravity\brain\74d0f51c-ee42-474a-b62a-11a9fe571ef7\posters"
)


def base_style(w: int, h: int) -> str:
    return f"""
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: {w}px; height: {h}px; overflow: hidden;
      font-family: "Noto Sans SC", "Microsoft YaHei", sans-serif;
      -webkit-font-smoothing: antialiased;
    }}
    .serif {{ font-family: "Noto Serif SC", "Noto Sans SC", serif; }}
    .canvas {{
      position: relative;
      width: {w}px; height: {h}px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }}
    """


def avatar_01_gold() -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(680px 680px at 50% 42%, rgba(245,158,11,0.28), transparent 66%),
    radial-gradient(500px 500px at 50% 82%, rgba(16,185,129,0.16), transparent 65%),
    linear-gradient(160deg, #090C14 0%, #151210 55%, #0D0B0A 100%);
  color: #FFFFFF;
}}
.vinyl-rings {{
  position: absolute;
  inset: 0;
  pointer-events: none;
}}
.safe-ring {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 5px solid rgba(251,191,36,0.52);
  box-shadow: inset 0 0 60px rgba(245,158,11,0.16), 0 0 40px rgba(245,158,11,0.14);
  pointer-events: none;
}}
.content {{
  position: relative;
  z-index: 3;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: -64px;
}}
.top-badge {{
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: rgba(245,158,11,0.20);
  border: 2px solid rgba(251,191,36,0.62);
  color: #FDE68A;
  font-size: 40px;
  font-weight: 800;
  padding: 10px 36px;
  border-radius: 999px;
  letter-spacing: 5px;
}}
.city {{
  font-size: 236px;
  line-height: 1.04;
  font-weight: 900;
  letter-spacing: 12px;
  background: linear-gradient(180deg, #FFFBEB 0%, #FDE68A 45%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 12px 28px rgba(0,0,0,0.55));
  margin-left: 12px;
}}
.role {{
  font-size: 148px;
  line-height: 1.08;
  font-weight: 900;
  letter-spacing: 10px;
  color: #FFFFFF;
  text-shadow: 0 10px 26px rgba(0,0,0,0.65);
  margin-left: 10px;
}}
.sub-pill {{
  margin-top: 18px;
  background: rgba(255,255,255,0.10);
  border: 2px solid rgba(255,255,255,0.24);
  color: #F8FAFC;
  font-size: 42px;
  font-weight: 800;
  padding: 12px 42px;
  border-radius: 999px;
  letter-spacing: 6px;
}}
</style></head>
<body>
<div class="canvas">
  <svg class="vinyl-rings" viewBox="0 0 1080 1080" width="1080" height="1080">
    <defs>
      <clipPath id="innerGoldClip"><circle cx="540" cy="540" r="476"/></clipPath>
    </defs>
    <circle cx="540" cy="540" r="452" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="2"/>
    <circle cx="540" cy="540" r="404" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="2"/>
    <circle cx="540" cy="540" r="356" fill="none" stroke="rgba(255,255,255,0.04)" stroke-width="2"/>
    <!-- Cleanly clipped bottom fretboard strings & glowing chord dots well below text pill -->
    <g clip-path="url(#innerGoldClip)">
      <line x1="210" y1="862" x2="870" y2="862" stroke="#FDE68A" stroke-width="2.5" opacity="0.42"/>
      <line x1="210" y1="888" x2="870" y2="888" stroke="#FBBF24" stroke-width="3" opacity="0.42"/>
      <line x1="210" y1="914" x2="870" y2="914" stroke="#F59E0B" stroke-width="3.6" opacity="0.42"/>
      <line x1="210" y1="940" x2="870" y2="940" stroke="#D97706" stroke-width="4.2" opacity="0.38"/>
      <circle cx="420" cy="888" r="14" fill="#F59E0B" stroke="#FFFBEB" stroke-width="2.5"/>
      <circle cx="540" cy="914" r="16" fill="#10B981" stroke="#ECFDF5" stroke-width="2.5"/>
      <circle cx="660" cy="862" r="14" fill="#F59E0B" stroke="#FFFBEB" stroke-width="2.5"/>
    </g>
  </svg>
  <div class="safe-ring"></div>
  <div class="content">
    <div class="top-badge">佳茵乐器</div>
    <div class="city serif">临城</div>
    <div class="role">冯老师</div>
    <div class="sub-pill">吉他 · 伴学</div>
  </div>
</div>
</body></html>"""


def avatar_02_warm_orange() -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(620px 620px at 30% 22%, rgba(254,240,138,0.42), transparent 60%),
    linear-gradient(150deg, #FF9500 0%, #F97316 46%, #DC2626 100%);
  color: #FFFFFF;
}}
.ring-inner {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 6px solid rgba(255,255,255,0.45);
  pointer-events: none;
}}
.content {{
  position: relative;
  z-index: 3;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
}}
.pick-icon {{
  width: 118px;
  height: 118px;
  display: flex;
  align-items: center;
  justify-content: center;
}}
.city {{
  font-size: 248px;
  line-height: 1.02;
  font-weight: 900;
  letter-spacing: 14px;
  color: #FFFFFF;
  text-shadow: 0 14px 30px rgba(124,45,18,0.42);
  margin-left: 14px;
}}
.name-bar {{
  background: #18100C;
  color: #FDE68A;
  font-size: 98px;
  font-weight: 900;
  padding: 18px 66px;
  border-radius: 999px;
  letter-spacing: 8px;
  box-shadow: 0 16px 36px rgba(124,45,18,0.38);
  border: 4px solid rgba(254,240,138,0.45);
}}
.foot {{
  font-size: 44px;
  font-weight: 800;
  color: #FFFBEB;
  letter-spacing: 6px;
  opacity: 0.96;
}}
</style></head>
<body>
<div class="canvas">
  <div class="ring-inner"></div>
  <div class="content">
    <div class="pick-icon">
      <svg viewBox="0 0 120 120" width="118" height="118">
        <path d="M60 10 C96 10 108 38 96 72 C86 98 70 112 60 114 C50 112 34 98 24 72 C12 38 24 10 60 10 Z"
              fill="#FFFBEB" stroke="#18100C" stroke-width="6"/>
        <circle cx="60" cy="54" r="18" fill="#EA580C"/>
        <path d="M56 42 L56 68 M66 38 L66 64 M56 42 L66 38" stroke="#FFFBEB" stroke-width="5" stroke-linecap="round" fill="none"/>
      </svg>
    </div>
    <div class="city">临城</div>
    <div class="name-bar">弹琴老冯</div>
    <div class="foot">学琴 · 免费伴学</div>
  </div>
</div>
</body></html>"""


def avatar_03_fretglow() -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(640px 580px at 50% 34%, rgba(16,185,129,0.22), transparent 65%),
    radial-gradient(640px 560px at 50% 80%, rgba(245,158,11,0.26), transparent 65%),
    linear-gradient(165deg, #070B14 0%, #10192B 55%, #17120E 100%);
  color: #FFFFFF;
}}
.ring {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 5px solid rgba(52,211,153,0.48);
  pointer-events: none;
}}
.content {{
  position: relative;
  z-index: 3;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}}
.kicker {{
  font-size: 42px;
  font-weight: 800;
  color: #6EE7B7;
  letter-spacing: 8px;
}}
.city {{
  font-size: 232px;
  line-height: 1.04;
  font-weight: 900;
  letter-spacing: 12px;
  color: #FFFFFF;
  margin-left: 12px;
}}
.brand {{
  font-size: 152px;
  line-height: 1.06;
  font-weight: 900;
  letter-spacing: 12px;
  background: linear-gradient(90deg, #6EE7B7 0%, #FDE68A 55%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-left: 12px;
}}
.fret-pill {{
  margin-top: 12px;
  width: 580px;
  height: 108px;
}}
</style></head>
<body>
<div class="canvas">
  <div class="ring"></div>
  <div class="content">
    <div class="kicker">佳茵乐器 · 官方</div>
    <div class="city">临城</div>
    <div class="brand serif">指板光</div>
    <div class="fret-pill">
      <svg viewBox="0 0 580 108" width="580" height="108">
        <rect x="10" y="10" width="560" height="88" rx="22" fill="#231610" stroke="#78513B" stroke-width="4"/>
        <rect x="135" y="12" width="5" height="84" fill="#CBD5E1"/>
        <rect x="275" y="12" width="5" height="84" fill="#CBD5E1"/>
        <rect x="415" y="12" width="5" height="84" fill="#CBD5E1"/>
        <line x1="16" y1="30" x2="564" y2="30" stroke="#E2E8F0" stroke-width="2.5"/>
        <line x1="16" y1="54" x2="564" y2="54" stroke="#FDE68A" stroke-width="3.5"/>
        <line x1="16" y1="78" x2="564" y2="78" stroke="#F59E0B" stroke-width="4.5"/>
        <circle cx="205" cy="30" r="16" fill="#F59E0B" stroke="#FFFBEB" stroke-width="3"/>
        <circle cx="345" cy="54" r="17" fill="#10B981" stroke="#ECFDF5" stroke-width="3"/>
        <circle cx="485" cy="78" r="16" fill="#F59E0B" stroke="#FFFBEB" stroke-width="3"/>
      </svg>
    </div>
  </div>
</div>
</body></html>"""


def douyin_banner() -> str:
    """1125x633 Douyin profile header cover (safe top 95px & bottom-left avatar area)."""
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1125, 633)}
.canvas {{
  background:
    radial-gradient(640px 420px at 84% 25%, rgba(245,158,11,0.26), transparent 62%),
    radial-gradient(520px 380px at 18% 82%, rgba(16,185,129,0.16), transparent 62%),
    linear-gradient(155deg, #070A13 0%, #121726 55%, #1A130D 100%);
  color: #FFFFFF;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 112px 64px 52px;
}}
.top-tag {{
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(245,158,11,0.18);
  border: 1.5px solid rgba(251,191,36,0.5);
  color: #FDE68A;
  font-size: 24px;
  font-weight: 800;
  padding: 8px 22px;
  border-radius: 999px;
  letter-spacing: 2px;
}}
.headline {{
  margin-top: 22px;
  font-size: 64px;
  line-height: 1.15;
  font-weight: 900;
  letter-spacing: 2px;
}}
.headline span {{
  background: linear-gradient(90deg, #FEF08A, #F59E0B);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}}
.sub {{
  margin-top: 14px;
  font-size: 27px;
  color: #CBD5E1;
  font-weight: 600;
}}
.pills {{
  margin-top: 28px;
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
}}
.pill {{
  background: rgba(255,255,255,0.08);
  border: 1.5px solid rgba(255,255,255,0.16);
  color: #F8FAFC;
  font-size: 22px;
  font-weight: 800;
  padding: 10px 22px;
  border-radius: 14px;
}}
.pill.em {{
  background: rgba(16,185,129,0.18);
  border-color: rgba(52,211,153,0.45);
  color: #A7F3D0;
}}
.fret-bg {{
  position: absolute;
  right: -36px;
  bottom: 26px;
  width: 560px;
  opacity: 0.92;
  transform: rotate(-8deg);
  pointer-events: none;
}}
</style></head>
<body>
<div class="canvas">
  <div class="top-tag">河北邢台 · 临城本地实拍分享</div>
  <h1 class="headline serif">临城佳茵乐器 · <span>冯老师</span></h1>
  <p class="sub">把枯燥练琴和辅导作业，做成孩子爱用的小工具</p>
  <div class="pills">
    <span class="pill">🎸 钢琴 · 声乐 · 吉他</span>
    <span class="pill em">🔧 新店免费检弦距</span>
    <span class="pill">📱 发光指板 · 免费伴学</span>
  </div>
  <div class="fret-bg">
    <svg viewBox="0 0 560 156" width="560" height="156">
      <rect x="8" y="8" width="544" height="140" rx="20" fill="#22150F" stroke="#6B442E" stroke-width="3"/>
      <rect x="115" y="10" width="4" height="136" fill="#CBD5E1"/>
      <rect x="225" y="10" width="4" height="136" fill="#CBD5E1"/>
      <rect x="335" y="10" width="4" height="136" fill="#CBD5E1"/>
      <rect x="445" y="10" width="4" height="136" fill="#CBD5E1"/>
      <line x1="12" y1="32" x2="548" y2="32" stroke="#E2E8F0" stroke-width="1.8"/>
      <line x1="12" y1="54" x2="548" y2="54" stroke="#CBD5E1" stroke-width="2.2"/>
      <line x1="12" y1="76" x2="548" y2="76" stroke="#FDE68A" stroke-width="2.8"/>
      <line x1="12" y1="98" x2="548" y2="98" stroke="#FBBF24" stroke-width="3.2"/>
      <line x1="12" y1="120" x2="548" y2="120" stroke="#F59E0B" stroke-width="3.8"/>
      <circle cx="170" cy="54" r="14" fill="#F59E0B" stroke="#FFFBEB" stroke-width="2.5"/>
      <circle cx="280" cy="98" r="14" fill="#F59E0B" stroke="#FFFBEB" stroke-width="2.5"/>
      <circle cx="390" cy="120" r="15" fill="#10B981" stroke="#ECFDF5" stroke-width="2.5"/>
    </svg>
  </div>
</div>
</body></html>"""


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    jobs = [
        ("douyin_avatar_01_gold.png", 1080, 1080, avatar_01_gold()),
        ("douyin_avatar_02_warm_orange.png", 1080, 1080, avatar_02_warm_orange()),
        ("douyin_avatar_03_fretglow.png", 1080, 1080, avatar_03_fretglow()),
        ("douyin_profile_banner.png", 1125, 633, douyin_banner()),
    ]

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        for filename, w, h, html_doc in jobs:
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
            page = ctx.new_page()
            page.set_content(html_doc, wait_until="load")
            page.evaluate("() => document.fonts.ready")
            out_file = OUT_DIR / filename
            page.screenshot(path=str(out_file), full_page=False)
            art_file = ARTIFACT_DIR / filename
            art_file.write_bytes(out_file.read_bytes())
            ctx.close()
            print(f"[OK] {filename} ({w}x{h}, {out_file.stat().st_size / 1024:.1f} KB)")
        browser.close()


if __name__ == "__main__":
    main()
