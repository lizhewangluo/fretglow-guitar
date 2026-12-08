#!/usr/bin/env python3
"""
Render 3 circular-safe 1080x1080 Douyin Avatars + 1 1125x633 Douyin Profile Banner
specifically for a LOCAL COUNTY DEVELOPER persona attracting Lincheng students & parents.
"""

from __future__ import annotations

from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent
OUT_DIR = BASE_DIR / "out" / "douyin-dev"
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
    .mono {{ font-family: "Consolas", "Cascadia Code", "Courier New", monospace; }}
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


def dev_avatar_01_geek_cyan() -> str:
    """Dark obsidian + electric cyan/emerald IDE geek badge — crisp at 40x40px."""
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(640px 640px at 50% 38%, rgba(56,189,248,0.24), transparent 64%),
    radial-gradient(560px 560px at 50% 82%, rgba(16,185,129,0.22), transparent 64%),
    linear-gradient(160deg, #060913 0%, #0E172A 55%, #09131C 100%);
  color: #FFFFFF;
}}
.ring {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 6px solid rgba(56,189,248,0.62);
  box-shadow: inset 0 0 60px rgba(56,189,248,0.16), 0 0 36px rgba(56,189,248,0.18);
  pointer-events: none;
}}
.bg-grid {{
  position: absolute;
  inset: 64px;
  border-radius: 50%;
  background-image:
    linear-gradient(rgba(56,189,248,0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56,189,248,0.07) 1px, transparent 1px);
  background-size: 56px 56px;
  pointer-events: none;
}}
.content {{
  position: relative;
  z-index: 3;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}}
.code-tag {{
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(56,189,248,0.16);
  border: 2px solid rgba(56,189,248,0.55);
  color: #7DD3FC;
  font-size: 38px;
  font-weight: 800;
  padding: 10px 34px;
  border-radius: 999px;
  letter-spacing: 3px;
}}
.city {{
  font-size: 244px;
  line-height: 1.02;
  font-weight: 900;
  letter-spacing: 14px;
  color: #FFFFFF;
  text-shadow: 0 12px 28px rgba(0,0,0,0.55);
  margin-left: 14px;
}}
.role {{
  font-size: 152px;
  line-height: 1.06;
  font-weight: 900;
  letter-spacing: 12px;
  background: linear-gradient(90deg, #38BDF8 0%, #34D399 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-left: 12px;
}}
.sub-pill {{
  margin-top: 12px;
  background: rgba(16,185,129,0.20);
  border: 2px solid rgba(52,211,153,0.52);
  color: #A7F3D0;
  font-size: 40px;
  font-weight: 800;
  padding: 12px 42px;
  border-radius: 999px;
  letter-spacing: 5px;
}}
</style></head>
<body>
<div class="canvas">
  <div class="bg-grid"></div>
  <div class="ring"></div>
  <div class="content">
    <div class="code-tag mono">&lt; 独立开发者 /&gt;</div>
    <div class="city">临城</div>
    <div class="role">写代码</div>
    <div class="sub-pill">免费学习工具</div>
  </div>
</div>
</body></html>"""


def dev_avatar_02_electric_blue() -> str:
    """High-pop electric blue + gold badge — stands out sharply in Douyin feed for parents & students."""
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(620px 620px at 30% 20%, rgba(96,165,250,0.45), transparent 60%),
    linear-gradient(150deg, #2563EB 0%, #4338CA 52%, #1E1B4B 100%);
  color: #FFFFFF;
}}
.ring {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 6px solid rgba(255,255,255,0.46);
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
.icon-box {{
  width: 112px;
  height: 112px;
  border-radius: 30px;
  background: #FFFFFF;
  color: #1D4ED8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 56px;
  font-weight: 900;
  box-shadow: 0 14px 32px rgba(15,23,42,0.35);
}}
.city {{
  font-size: 248px;
  line-height: 1.02;
  font-weight: 900;
  letter-spacing: 14px;
  color: #FFFFFF;
  text-shadow: 0 14px 30px rgba(15,23,42,0.42);
  margin-left: 14px;
}}
.pill-bar {{
  background: #F59E0B;
  color: #0B0E17;
  font-size: 92px;
  font-weight: 900;
  padding: 16px 60px;
  border-radius: 999px;
  letter-spacing: 6px;
  box-shadow: 0 16px 34px rgba(15,23,42,0.36);
}}
.foot {{
  font-size: 44px;
  font-weight: 800;
  color: #E0E7FF;
  letter-spacing: 6px;
}}
</style></head>
<body>
<div class="canvas">
  <div class="ring"></div>
  <div class="content">
    <div class="icon-box mono">&lt;/&gt;</div>
    <div class="city">临城</div>
    <div class="pill-bar">免费伴学</div>
    <div class="foot">本地程序员自研</div>
  </div>
</div>
</body></html>"""


def dev_avatar_03_neon_terminal() -> str:
    """Minimalist charcoal + neon emerald terminal prompt — super appealing to students & young parents."""
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1080, 1080)}
.canvas {{
  background:
    radial-gradient(620px 580px at 50% 45%, rgba(16,185,129,0.22), transparent 64%),
    linear-gradient(165deg, #090C12 0%, #111827 100%);
  color: #FFFFFF;
}}
.ring {{
  position: absolute;
  inset: 58px;
  border-radius: 50%;
  border: 6px solid #10B981;
  box-shadow: 0 0 38px rgba(16,185,129,0.25);
  pointer-events: none;
}}
.content {{
  position: relative;
  z-index: 3;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}}
.dots {{
  display: flex;
  gap: 16px;
  margin-bottom: 6px;
}}
.dot {{
  width: 24px; height: 24px; border-radius: 50%;
}}
.city {{
  font-size: 242px;
  line-height: 1.02;
  font-weight: 900;
  letter-spacing: 14px;
  color: #FFFFFF;
  margin-left: 14px;
}}
.coder {{
  font-size: 164px;
  line-height: 1.05;
  font-weight: 900;
  letter-spacing: 14px;
  color: #34D399;
  margin-left: 14px;
}}
.sub {{
  margin-top: 12px;
  font-size: 42px;
  font-weight: 800;
  color: #CBD5E1;
  letter-spacing: 5px;
}}
</style></head>
<body>
<div class="canvas">
  <div class="ring"></div>
  <div class="content">
    <div class="dots">
      <span class="dot" style="background:#EF4444;"></span>
      <span class="dot" style="background:#F59E0B;"></span>
      <span class="dot" style="background:#10B981;"></span>
    </div>
    <div class="city">临城</div>
    <div class="coder">码农</div>
    <div class="sub">给本地娃做小工具</div>
  </div>
</div>
</body></html>"""


def dev_profile_banner() -> str:
    """1125x633 Douyin profile header cover (safe top 95px & bottom-left avatar area)."""
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"/><style>
{base_style(1125, 633)}
.canvas {{
  background:
    radial-gradient(620px 420px at 84% 24%, rgba(56,189,248,0.24), transparent 62%),
    radial-gradient(540px 380px at 18% 82%, rgba(16,185,129,0.18), transparent 62%),
    linear-gradient(155deg, #060913 0%, #0E172A 56%, #0B1320 100%);
  color: #FFFFFF;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 110px 60px 48px;
}}
.top-tag {{
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(56,189,248,0.16);
  border: 1.5px solid rgba(56,189,248,0.52);
  color: #7DD3FC;
  font-size: 22px;
  font-weight: 800;
  padding: 7px 22px;
  border-radius: 999px;
  letter-spacing: 1.5px;
}}
.headline {{
  margin-top: 20px;
  font-size: 56px;
  line-height: 1.18;
  font-weight: 900;
  letter-spacing: 1px;
}}
.headline span {{
  background: linear-gradient(90deg, #38BDF8, #34D399);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}}
.sub {{
  margin-top: 12px;
  font-size: 25px;
  color: #CBD5E1;
  font-weight: 600;
}}
.pills {{
  margin-top: 24px;
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}}
.pill {{
  background: rgba(255,255,255,0.08);
  border: 1.5px solid rgba(255,255,255,0.16);
  color: #F8FAFC;
  font-size: 20px;
  font-weight: 800;
  padding: 9px 18px;
  border-radius: 13px;
}}
.pill.em {{
  background: rgba(16,185,129,0.18);
  border-color: rgba(52,211,153,0.45);
  color: #A7F3D0;
}}
.code-card {{
  position: absolute;
  right: 42px;
  bottom: 34px;
  width: 390px;
  background: rgba(15,23,42,0.90);
  border: 1.5px solid rgba(56,189,248,0.36);
  border-radius: 18px;
  padding: 16px 20px;
  box-shadow: 0 18px 40px rgba(0,0,0,0.45);
}}
.cc-dots {{
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}}
.cc-dots span {{
  width: 11px; height: 11px; border-radius: 50%;
}}
.cc-code {{
  font-size: 18px;
  line-height: 1.6;
  color: #E2E8F0;
}}
.kw {{ color: #38BDF8; font-weight: 700; }}
.str {{ color: #FDE68A; }}
.cm {{ color: #34D399; }}
</style></head>
<body>
<div class="canvas">
  <div class="top-tag mono">&gt;_ 河北邢台 · 临城本地独立开发者</div>
  <h1 class="headline">给临城学生和家长<br/><span>做零广告免费学习工具</span></h1>
  <p class="sub">用代码解决背单词枯燥、辅导作业头疼、新手练琴难</p>
  <div class="pills">
    <span class="pill em">🏆 课标单词 PK</span>
    <span class="pill">📝 AI 拍照讲题</span>
    <span class="pill">🎸 发光指板工具</span>
  </div>
  <div class="code-card">
    <div class="cc-dots">
      <span style="background:#EF4444;"></span>
      <span style="background:#F59E0B;"></span>
      <span style="background:#10B981;"></span>
    </div>
    <div class="cc-code mono">
      <div><span class="kw">const</span> city = <span class="str">"河北·临城"</span>;</div>
      <div><span class="kw">const</span> ads = <span class="kw">false</span>;</div>
      <div class="cm">// 本地学生家长免费用</div>
    </div>
  </div>
</div>
</body></html>"""


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    jobs = [
        ("dev_avatar_01_geek_cyan.png", 1080, 1080, dev_avatar_01_geek_cyan()),
        ("dev_avatar_02_electric_blue.png", 1080, 1080, dev_avatar_02_electric_blue()),
        ("dev_avatar_03_neon_terminal.png", 1080, 1080, dev_avatar_03_neon_terminal()),
        ("dev_profile_banner.png", 1125, 633, dev_profile_banner()),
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
