#!/usr/bin/env python3
"""
FretGlow / 佳茵乐器 · 可复用商业宣传海报生成引擎 (White-Label Ready)
用法:
  python marketing/render_posters.py
  python marketing/render_posters.py --config marketing/brand-kit.json --out marketing/out

换一家教育机构出图时，只需复制 brand-kit.json 修改机构名称、Logo、二维码、课程与主题色，
重新运行本脚本即可在 10 秒内批量生成 5 张高清印刷/朋友圈级 PNG 海报。
"""

from __future__ import annotations

import argparse
import base64
import html
import io
import json
import mimetypes
from pathlib import Path
from typing import Any

import qrcode
from playwright.sync_api import sync_playwright


BASE_DIR = Path(__file__).resolve().parent


def b64_file(path: Path) -> str:
    mime, _ = mimetypes.guess_type(str(path))
    if not mime:
        mime = "image/png"
    raw = path.read_bytes()
    return f"data:{mime};base64,{base64.b64encode(raw).decode('ascii')}"


def make_qr_data_uri(url: str, fill_color: str = "#111827", back_color: str = "#FFFFFF") -> str:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=2,
    )
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color=fill_color, back_color=back_color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return f"data:image/png;base64,{base64.b64encode(buf.getvalue()).decode('ascii')}"


def esc(value: Any) -> str:
    return html.escape(str(value or ""))


def base_css(width: int, height: int) -> str:
    return f"""
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: {width}px;
      height: {height}px;
      overflow: hidden;
      font-family: "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif;
      -webkit-font-smoothing: antialiased;
      text-rendering: geometricPrecision;
    }}
    .serif {{
      font-family: "Noto Serif SC", "Noto Sans SC", serif;
    }}
    .poster {{
      position: relative;
      width: {width}px;
      height: {height}px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }}
    .qr-img {{
      display: block;
      object-fit: contain;
      image-rendering: pixelated;
    }}
    """


def svg_fretboard_hero() -> str:
    """Precision 6-string rosewood acoustic fretboard SVG with glowing C-major chord dots."""
    strings_y = [38, 66, 94, 122, 150, 178]
    string_widths = [1.8, 2.2, 2.8, 3.4, 4.1, 4.8]
    string_colors = ["#E2E8F0", "#CBD5E1", "#FDE68A", "#FBBF24", "#F59E0B", "#D97706"]
    frets_x = [82, 206, 326, 442, 552, 656]
    string_lines = []
    for y, sw, col in zip(strings_y, string_widths, string_colors):
        string_lines.append(
            f'<line x1="24" y1="{y + 2}" x2="720" y2="{y + 2}" stroke="#000000" stroke-width="{sw}" opacity="0.55"/>'
            f'<line x1="24" y1="{y}" x2="720" y2="{y}" stroke="{col}" stroke-width="{sw}" opacity="0.95"/>'
        )
    fret_lines = []
    for x in frets_x:
        fret_lines.append(
            f'<rect x="{x}" y="22" width="5" height="172" rx="2" fill="url(#fretSilver)"/>'
        )
    # C major chord glowing nodes: B string fret 1 (finger 1 = C4), D string fret 2 (finger 2 = E3), A string fret 3 (finger 3 = C3 root)
    nodes = [
        (144, 66, "1", "#F59E0B", "C4"),
        (266, 122, "2", "#F59E0B", "E3"),
        (384, 150, "3", "#10B981", "C3"),
    ]
    node_svgs = []
    for cx, cy, finger, color, label in nodes:
        node_svgs.append(
            f"""
            <circle cx="{cx}" cy="{cy}" r="30" fill="{color}" opacity="0.22" filter="url(#glowBig)"/>
            <circle cx="{cx}" cy="{cy}" r="18" fill="{color}" stroke="#FFF7ED" stroke-width="2.5"/>
            <text x="{cx}" y="{cy + 6}" text-anchor="middle" fill="#0B0E17" font-size="16" font-weight="900">{finger}</text>
            """
        )
    return f"""
    <svg viewBox="0 0 740 216" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="rosewood" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#2B1B14"/>
          <stop offset="50%" stop-color="#1E120D"/>
          <stop offset="100%" stop-color="#140C08"/>
        </linearGradient>
        <linearGradient id="nutBone" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FFFBEB"/>
          <stop offset="100%" stop-color="#D6C7A9"/>
        </linearGradient>
        <linearGradient id="fretSilver" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#E5E7EB"/>
          <stop offset="50%" stop-color="#9CA3AF"/>
          <stop offset="100%" stop-color="#D1D5DB"/>
        </linearGradient>
        <linearGradient id="bronzeString" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#D97706"/>
          <stop offset="50%" stop-color="#FDE68A"/>
          <stop offset="100%" stop-color="#B45309"/>
        </linearGradient>
        <linearGradient id="steelString" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="50%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
        <filter id="glowBig" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="8"/>
        </filter>
      </defs>
      <rect x="20" y="18" width="704" height="180" rx="18" fill="url(#rosewood)" stroke="#5C3D2E" stroke-width="2.5"/>
      <rect x="20" y="18" width="704" height="10" rx="4" fill="#FDE68A" opacity="0.16"/>
      <rect x="20" y="188" width="704" height="10" rx="4" fill="#000000" opacity="0.45"/>
      <!-- Fret inlay dots (3rd & 5th fret) -->
      <circle cx="384" cy="108" r="7" fill="#F5E6C8" opacity="0.35"/>
      <circle cx="604" cy="108" r="7" fill="#F5E6C8" opacity="0.35"/>
      <!-- Nut -->
      <rect x="74" y="20" width="10" height="176" rx="2" fill="url(#nutBone)"/>
      {''.join(fret_lines)}
      {''.join(string_lines)}
      {''.join(node_svgs)}
      <!-- Open string badges -->
      <circle cx="48" cy="38" r="9" fill="none" stroke="#10B981" stroke-width="2.2"/>
      <circle cx="48" cy="94" r="9" fill="none" stroke="#10B981" stroke-width="2.2"/>
      <text x="48" y="184" text-anchor="middle" fill="#EF4444" font-size="18" font-weight="800">×</text>
    </svg>
    """


def build_poster_01_student_main(cfg: dict[str, Any], assets: dict[str, str]) -> str:
    b = cfg["brand"]
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<style>
{base_css(1080, 1920)}
.poster {{
  background:
    radial-gradient(900px 620px at 85% 18%, rgba(245,158,11,0.22), transparent 65%),
    radial-gradient(760px 580px at 15% 48%, rgba(16,185,129,0.14), transparent 65%),
    linear-gradient(165deg, #090C14 0%, #111522 52%, #17120E 100%);
  color: #F8FAFC;
  padding: 58px 56px 50px;
}}
.grid-bg {{
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: linear-gradient(180deg, rgba(0,0,0,0.6), transparent 72%);
  pointer-events: none;
}}
.top-bar {{
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
}}
.brand-pill {{
  display: inline-flex;
  align-items: center;
  gap: 14px;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(251,191,36,0.32);
  border-radius: 999px;
  padding: 10px 22px 10px 12px;
}}
.brand-logo {{
  width: 44px;
  height: 44px;
  border-radius: 12px;
}}
.brand-text {{
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #FEF3C7;
}}
.ver-pill {{
  background: linear-gradient(135deg, rgba(245,158,11,0.22), rgba(217,119,6,0.12));
  border: 1px solid rgba(245,158,11,0.45);
  color: #FCD34D;
  font-size: 20px;
  font-weight: 700;
  padding: 10px 22px;
  border-radius: 999px;
  letter-spacing: 0.6px;
}}
.hero-copy {{
  position: relative;
  z-index: 2;
  margin-top: 38px;
}}
.kicker {{
  font-size: 23px;
  font-weight: 600;
  color: #FBBF24;
  letter-spacing: 3px;
  margin-bottom: 14px;
}}
.headline {{
  font-size: 86px;
  line-height: 1.12;
  font-weight: 900;
  letter-spacing: 1px;
  color: #FFFFFF;
}}
.headline .gold {{
  background: linear-gradient(90deg, #FDE68A 0%, #F59E0B 55%, #FB923C 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}}
.subhead {{
  margin-top: 20px;
  font-size: 28px;
  line-height: 1.5;
  color: #CBD5E1;
  font-weight: 400;
}}
.stage-card {{
  position: relative;
  z-index: 2;
  margin-top: 38px;
  background: linear-gradient(145deg, rgba(255,255,255,0.08), rgba(255,255,255,0.03));
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 34px;
  padding: 34px 32px 32px;
  box-shadow: 0 28px 65px rgba(0,0,0,0.48);
}}
.stage-top {{
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}}
.chord-badge {{
  display: flex;
  align-items: center;
  gap: 14px;
}}
.chord-pill {{
  background: linear-gradient(135deg, #F59E0B, #EA580C);
  color: #0B0E17;
  font-size: 28px;
  font-weight: 900;
  padding: 6px 20px;
  border-radius: 14px;
}}
.chord-desc {{
  font-size: 22px;
  color: #E2E8F0;
  font-weight: 600;
}}
.tuner-chip {{
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(16,185,129,0.16);
  border: 1px solid rgba(16,185,129,0.48);
  padding: 8px 18px;
  border-radius: 999px;
  color: #6EE7B7;
  font-size: 20px;
  font-weight: 700;
}}
.dot-live {{
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #10B981;
  box-shadow: 0 0 12px #10B981;
}}
.fretboard-wrap {{
  width: 100%;
  height: 266px;
}}
.stage-metrics {{
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}}
.metric-box {{
  background: rgba(15,23,42,0.7);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 20px;
  padding: 16px 18px;
  text-align: center;
}}
.metric-val {{
  font-size: 32px;
  font-weight: 900;
  color: #FDE68A;
}}
.metric-lbl {{
  margin-top: 4px;
  font-size: 19px;
  color: #94A3B8;
}}
.features {{
  position: relative;
  z-index: 2;
  margin-top: 36px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}}
.feat-card {{
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 26px;
  padding: 28px 26px;
}}
.feat-head {{
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 10px;
}}
.feat-num {{
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(245,158,11,0.18);
  border: 1px solid rgba(245,158,11,0.45);
  color: #FCD34D;
  font-size: 20px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
}}
.feat-title {{
  font-size: 27px;
  font-weight: 800;
  color: #FFFFFF;
}}
.feat-desc {{
  font-size: 21px;
  line-height: 1.5;
  color: #CBD5E1;
}}
.bonus-strip {{
  position: relative;
  z-index: 2;
  margin-top: 30px;
  background: linear-gradient(90deg, rgba(99,102,241,0.22), rgba(16,185,129,0.18));
  border: 1px solid rgba(129,140,248,0.36);
  border-radius: 22px;
  padding: 22px 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}}
.bonus-left {{
  font-size: 22px;
  font-weight: 700;
  color: #E0E7FF;
}}
.bonus-left strong {{
  color: #6EE7B7;
}}
.bonus-tag {{
  background: rgba(255,255,255,0.14);
  color: #FFFFFF;
  font-size: 19px;
  font-weight: 700;
  padding: 7px 16px;
  border-radius: 999px;
}}
.footer {{
  position: relative;
  z-index: 2;
  margin-top: 26px;
  background: rgba(255,255,255,0.96);
  color: #0F172A;
  border-radius: 32px;
  padding: 26px 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.35);
}}
.foot-info {{
  flex: 1;
}}
.foot-store {{
  font-size: 30px;
  font-weight: 900;
  color: #0F172A;
}}
.foot-loc {{
  margin-top: 6px;
  font-size: 21px;
  color: #475569;
  font-weight: 600;
}}
.foot-contact {{
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 22px;
  font-weight: 700;
  color: #1E293B;
}}
.foot-url {{
  margin-top: 10px;
  display: inline-block;
  background: #FEF3C7;
  color: #92400E;
  font-size: 19px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 10px;
}}
.qr-group {{
  display: flex;
  gap: 18px;
  flex-shrink: 0;
}}
.qr-card {{
  width: 174px;
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 10px 10px 10px;
  text-align: center;
}}
.qr-card img {{
  width: 150px;
  height: 150px;
  border-radius: 10px;
  margin: 0 auto;
}}
.qr-cap {{
  margin-top: 7px;
  font-size: 17px;
  font-weight: 800;
  color: #0F172A;
}}
</style>
</head>
<body>
<div class="poster">
  <div class="grid-bg"></div>
  <div>
    <div class="top-bar">
      <div class="brand-pill">
        <img class="brand-logo" src="{assets['logo']}" alt="logo"/>
        <span class="brand-text">{esc(b['institutionName'])} · {esc(b['appName'])}</span>
      </div>
      <div class="ver-pill">{esc(b['version'])} 正式版 · 零广告</div>
    </div>

    <div class="hero-copy">
      <div class="kicker">智能吉他跟弹 · 声学调音 · 作业督学</div>
      <h1 class="headline serif">把私人吉他老师<br/><span class="gold">装进你的手机</span></h1>
      <p class="subhead">零基础看得懂、在家练不跑偏、老师随时布置每日作业与点评</p>
    </div>

    <div class="stage-card">
      <div class="stage-top">
        <div class="chord-badge">
          <span class="chord-pill">C 大三和弦</span>
          <span class="chord-desc">按亮灯品格 · 麦克风实时判定音准</span>
        </div>
        <div class="tuner-chip"><span class="dot-live"></span>C3 · 130.8Hz · 已准</div>
      </div>
      <div class="fretboard-wrap">{svg_fretboard_hero()}</div>
      <div class="stage-metrics">
        <div class="metric-box">
          <div class="metric-val">108+ 首</div>
          <div class="metric-lbl">精选分层教学曲库</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">±1 音分</div>
          <div class="metric-lbl">YIN 声学调音引擎</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">全端同步</div>
          <div class="metric-lbl">安卓正式版 / 苹果 / 网页</div>
        </div>
      </div>
    </div>

    <div class="features">
      <div class="feat-card">
        <div class="feat-head">
          <span class="feat-num">01</span>
          <span class="feat-title">发光指板 · 跟弹不迷路</span>
        </div>
        <p class="feat-desc">指板同步亮灯提示左右手指法，支持 0.5x 慢速循环与麦克风弹对自动走下一小节。</p>
      </div>
      <div class="feat-card">
        <div class="feat-head">
          <span class="feat-num">02</span>
          <span class="feat-title">专业调音 + 精准节拍器</span>
        </div>
        <p class="feat-desc">升级高音弦 YIN 拾音算法与 A4 频率微调，拖动 BPM 不卡顿，练琴一步到位。</p>
      </div>
      <div class="feat-card">
        <div class="feat-head">
          <span class="feat-num">03</span>
          <span class="feat-title">AI 拍谱拆解 &amp; A4 打印</span>
        </div>
        <p class="feat-desc">拍下纸质谱或导入简谱，自动生成和弦级数、变调夹方案与高清 A4 纸质乐谱。</p>
      </div>
      <div class="feat-card">
        <div class="feat-head">
          <span class="feat-num">04</span>
          <span class="feat-title">老师云端作业 &amp; 练琴战报</span>
        </div>
        <p class="feat-desc">绑定班级码直达本周目标 BPM 曲目，每次练完一键生成打卡战报发家长群。</p>
      </div>
    </div>

    <div class="bonus-strip">
      <div class="bonus-left">附赠家长福利：同一账号同步解锁 <strong>AI 互动白板讲题</strong> + <strong>《词海擂台》英语单词 PK</strong></div>
      <span class="bonus-tag">一站省心</span>
    </div>
  </div>

  <div class="footer">
    <div class="foot-info">
      <div class="foot-store">{esc(b['institutionName'])} · {esc(b['teacherName'])}</div>
      <div class="foot-loc">{esc(b['fullLocation'])}</div>
      <div class="foot-contact">
        <span>预约验琴 / 试听：{esc(b['phone'])}</span>
        <span>官方微信：{esc(b['wechatId'])}</span>
      </div>
      <div class="foot-url">{esc(b['appUrl'].replace('https://', ''))}</div>
    </div>
    <div class="qr-group">
      <div class="qr-card">
        <img class="qr-img" src="{assets['qr_download']}" alt="App QR"/>
        <div class="qr-cap">扫码下载 / 体验</div>
      </div>
      <div class="qr-card">
        <img class="qr-img" src="{assets['wechat_qr']}" alt="WeChat QR"/>
        <div class="qr-cap">加老师约体验课</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def build_poster_02_referral_fission(cfg: dict[str, Any], assets: dict[str, str]) -> str:
    b = cfg["brand"]
    courses = cfg["courses"]
    course_cards = []
    for c in courses[:4]:
        course_cards.append(
            f"""
            <div class="course-card">
              <div class="c-top">
                <span class="c-badge">{esc(c['badge'])}</span>
                <span class="c-reward">{esc(c['commissionLabel'])}</span>
              </div>
              <div class="c-title">{esc(c['title'])}</div>
              <div class="c-sub">{esc(c['subtitle'])}</div>
              <div class="c-price-row">
                <span class="c-price"><em>¥</em>{esc(c['price'])}</span>
                <span class="c-orig">原价 ¥{esc(c['originalPrice'])}</span>
                <span class="c-fee">0 平台抽成直付</span>
              </div>
            </div>
            """
        )
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<style>
{base_css(1080, 1920)}
.poster {{
  background:
    radial-gradient(880px 560px at 90% 6%, rgba(245,158,11,0.22), transparent 62%),
    radial-gradient(640px 500px at 10% 30%, rgba(220,38,38,0.10), transparent 65%),
    linear-gradient(175deg, #FFFDF7 0%, #FDF4E3 55%, #F9ECD4 100%);
  color: #1F1610;
  padding: 54px 54px 48px;
}}
.top-row {{
  display: flex;
  align-items: center;
  justify-content: space-between;
}}
.store-tag {{
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: #1F1610;
  color: #FEF3C7;
  padding: 10px 22px 10px 12px;
  border-radius: 999px;
  font-size: 21px;
  font-weight: 700;
}}
.store-tag img {{
  width: 38px;
  height: 38px;
  border-radius: 10px;
}}
.zero-badge {{
  background: #DC2626;
  color: #FFFFFF;
  font-size: 21px;
  font-weight: 800;
  padding: 10px 22px;
  border-radius: 999px;
  letter-spacing: 0.5px;
}}
.hero {{
  margin-top: 34px;
  background: linear-gradient(135deg, #1F140E 0%, #3A1D12 58%, #592513 100%);
  color: #FFFBEB;
  border-radius: 36px;
  padding: 44px 40px 42px;
  box-shadow: 0 24px 55px rgba(89,37,19,0.24);
  position: relative;
  overflow: hidden;
}}
.hero::after {{
  content: "";
  position: absolute;
  right: -60px;
  top: -60px;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(251,191,36,0.34), transparent 70%);
}}
.hero-kicker {{
  font-size: 22px;
  color: #FCD34D;
  font-weight: 700;
  letter-spacing: 2px;
}}
.hero-title {{
  margin-top: 10px;
  font-size: 72px;
  line-height: 1.15;
  font-weight: 900;
}}
.hero-title span {{
  color: #FBBF24;
}}
.hero-sub {{
  margin-top: 14px;
  font-size: 25px;
  color: #FDE68A;
  line-height: 1.48;
  opacity: 0.94;
}}
.steps-panel {{
  margin-top: 34px;
  background: #FFFFFF;
  border: 2px solid #F3DFC1;
  border-radius: 30px;
  padding: 30px 28px;
}}
.sec-label {{
  font-size: 24px;
  font-weight: 900;
  color: #7C2D12;
  margin-bottom: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}}
.sec-label small {{
  font-size: 19px;
  color: #9A3412;
  font-weight: 600;
}}
.steps-grid {{
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}}
.step-box {{
  background: #FFF9EE;
  border: 1.5px solid #F6D8A8;
  border-radius: 22px;
  padding: 20px 18px;
}}
.step-num {{
  display: inline-block;
  background: #D97706;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 900;
  padding: 4px 12px;
  border-radius: 999px;
  margin-bottom: 10px;
}}
.step-h {{
  font-size: 24px;
  font-weight: 900;
  color: #1F1610;
  margin-bottom: 6px;
}}
.step-p {{
  font-size: 18px;
  line-height: 1.5;
  color: #57534E;
}}
.courses-section {{
  margin-top: 34px;
}}
.courses-grid {{
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22px;
}}
.course-card {{
  background: #FFFFFF;
  border: 1.5px solid #EFE0C6;
  border-radius: 26px;
  padding: 26px 24px 24px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 10px 24px rgba(124,45,18,0.06);
}}
.c-top {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}}
.c-badge {{
  background: #FEF3C7;
  color: #92400E;
  font-size: 17px;
  font-weight: 800;
  padding: 5px 12px;
  border-radius: 999px;
}}
.c-reward {{
  background: #FEF2F2;
  color: #B91C1C;
  border: 1px solid #FECACA;
  font-size: 16px;
  font-weight: 800;
  padding: 4px 11px;
  border-radius: 999px;
}}
.c-title {{
  font-size: 24px;
  font-weight: 900;
  color: #1C1917;
  line-height: 1.3;
}}
.c-sub {{
  margin-top: 8px;
  font-size: 18px;
  color: #57534E;
  line-height: 1.42;
}}
.c-price-row {{
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #E7D5B8;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}}
.c-price {{
  font-size: 38px;
  font-weight: 900;
  color: #DC2626;
}}
.c-price em {{
  font-style: normal;
  font-size: 22px;
  margin-right: 2px;
}}
.c-orig {{
  font-size: 18px;
  color: #A8A29E;
  text-decoration: line-through;
}}
.c-fee {{
  font-size: 16px;
  font-weight: 700;
  color: #059669;
  background: #ECFDF5;
  padding: 4px 10px;
  border-radius: 8px;
}}
.trust-bar {{
  margin-top: 32px;
  background: #FEF3C7;
  border: 1.5px solid #F59E0B;
  border-radius: 20px;
  padding: 20px 24px;
  font-size: 21px;
  font-weight: 800;
  color: #78350F;
  text-align: center;
}}
.footer {{
  margin-top: 22px;
  background: #1F1610;
  color: #FFFBEB;
  border-radius: 30px;
  padding: 24px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}}
.f-left {{
  flex: 1;
}}
.f-title {{
  font-size: 29px;
  font-weight: 900;
  color: #FDE68A;
}}
.f-desc {{
  margin-top: 8px;
  font-size: 20px;
  color: #E7E5E4;
  line-height: 1.5;
}}
.f-meta {{
  margin-top: 12px;
  font-size: 21px;
  font-weight: 700;
  color: #FBBF24;
}}
.qr-group {{
  display: flex;
  gap: 16px;
}}
.qr-card {{
  width: 168px;
  background: #FFFFFF;
  border-radius: 18px;
  padding: 9px;
  text-align: center;
}}
.qr-card img {{
  width: 148px;
  height: 148px;
  border-radius: 8px;
  margin: 0 auto;
}}
.qr-cap {{
  margin-top: 6px;
  font-size: 16px;
  font-weight: 800;
  color: #1F1610;
}}
</style>
</head>
<body>
<div class="poster">
  <div>
    <div class="top-row">
      <div class="store-tag">
        <img src="{assets['logo']}" alt="logo"/>
        <span>{esc(b['institutionName'])} · 老带新推荐激励计划</span>
      </div>
      <div class="zero-badge">0 平台抽成 · 公开透明</div>
    </div>

    <div class="hero">
      <div class="hero-kicker">老学员 / 家长专属福利</div>
      <h1 class="hero-title serif">推荐好友学吉他<br/><span>现金返佣 + 积分</span> 双重礼</h1>
      <p class="hero-sub">学费 100% 直付{esc(b['institutionName'])}不扣平台手续费，老师后台核销后推荐人自动到账，可提现也可抵学费</p>
    </div>

    <div class="steps-panel">
      <div class="sec-label">
        <span>3 步轻松赚返佣 · 账目手机随时查</span>
        <small>合规一级直推 · 拒绝套路</small>
      </div>
      <div class="steps-grid">
        <div class="step-box">
          <span class="step-num">STEP 1</span>
          <div class="step-h">领专属邀请码</div>
          <div class="step-p">登录《指板光》返佣中心，一键复制专属邀请链接。</div>
        </div>
        <div class="step-box">
          <span class="step-num">STEP 2</span>
          <div class="step-h">好友扫码直购</div>
          <div class="step-p">好友扫码注册并直付给老师，省去平台高额抽成费用。</div>
        </div>
        <div class="step-box">
          <span class="step-num">STEP 3</span>
          <div class="step-h">自动记账结算</div>
          <div class="step-p">老师一键核销开课，现金佣金与积分即刻计入个人账户。</div>
        </div>
      </div>
    </div>

    <div class="courses-section">
      <div class="sec-label">
        <span>本期热门精品课程与推荐奖励</span>
        <small>全部含免费验琴 / 手型指导</small>
      </div>
      <div class="courses-grid">
        {''.join(course_cards)}
      </div>
    </div>

    <div class="trust-bar">
      老学员练琴进步看得见 · 推荐亲友少走弯路买好琴 · 购课即同步解锁双端学习特权
    </div>
  </div>

  <div class="footer">
    <div class="f-left">
      <div class="f-title">{esc(b['fullLocation'])}</div>
      <div class="f-desc">咨询购课 / 领取推荐人资格 / 查返佣进度<br/>欢迎扫码或直接联系{esc(b['teacherName'])}</div>
      <div class="f-meta">电话：{esc(b['phone'])} &nbsp;|&nbsp; 微信：{esc(b['wechatId'])}</div>
    </div>
    <div class="qr-group">
      <div class="qr-card">
        <img class="qr-img" src="{assets['qr_courses']}" alt="Courses QR"/>
        <div class="qr-cap">扫码购课 / 领邀请码</div>
      </div>
      <div class="qr-card">
        <img class="qr-img" src="{assets['wechat_qr']}" alt="WeChat QR"/>
        <div class="qr-cap">加{esc(b['teacherName'])}咨询</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def build_poster_03_parent_allinone(cfg: dict[str, Any], assets: dict[str, str]) -> str:
    b = cfg["brand"]
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<style>
{base_css(1080, 1920)}
.poster {{
  background:
    radial-gradient(800px 500px at 88% 8%, rgba(245,158,11,0.14), transparent 60%),
    radial-gradient(700px 520px at 8% 58%, rgba(79,70,229,0.10), transparent 60%),
    radial-gradient(640px 480px at 90% 82%, rgba(5,150,105,0.10), transparent 60%),
    #F8F6F1;
  color: #18181B;
  padding: 54px 54px 48px;
}}
.header-bar {{
  display: flex;
  justify-content: space-between;
  align-items: center;
}}
.brand-chip {{
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: #FFFFFF;
  border: 1.5px solid #E4E4E7;
  border-radius: 999px;
  padding: 9px 22px 9px 11px;
  font-size: 21px;
  font-weight: 800;
  color: #18181B;
}}
.brand-chip img {{
  width: 38px;
  height: 38px;
  border-radius: 10px;
}}
.tag-clean {{
  background: #ECFDF5;
  color: #047857;
  border: 1.5px solid #A7F3D0;
  padding: 9px 20px;
  border-radius: 999px;
  font-size: 20px;
  font-weight: 800;
}}
.title-block {{
  margin-top: 40px;
}}
.eyebrow {{
  font-size: 22px;
  font-weight: 800;
  color: #4F46E5;
  letter-spacing: 2px;
}}
.main-title {{
  margin-top: 12px;
  font-size: 74px;
  line-height: 1.15;
  font-weight: 900;
  color: #09090B;
}}
.main-title .hl {{
  color: #D97706;
}}
.lead {{
  margin-top: 16px;
  font-size: 26px;
  line-height: 1.5;
  color: #52525B;
}}
.zones {{
  margin-top: 38px;
  display: flex;
  flex-direction: column;
  gap: 30px;
}}
.zone-card {{
  background: #FFFFFF;
  border-radius: 30px;
  padding: 36px 32px;
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 24px;
  box-shadow: 0 14px 36px rgba(24,24,27,0.06);
  border: 1.5px solid #E4E4E7;
}}
.zone-1 {{ border-left: 10px solid #F59E0B; }}
.zone-2 {{ border-left: 10px solid #4F46E5; }}
.zone-3 {{ border-left: 10px solid #10B981; }}
.z-body {{
  flex: 1;
}}
.z-pill {{
  display: inline-block;
  font-size: 18px;
  font-weight: 800;
  padding: 5px 14px;
  border-radius: 999px;
  margin-bottom: 10px;
}}
.p1 {{ background: #FEF3C7; color: #92400E; }}
.p2 {{ background: #EEF2FF; color: #3730A3; }}
.p3 {{ background: #ECFDF5; color: #065F46; }}
.z-title {{
  font-size: 32px;
  font-weight: 900;
  color: #18181B;
}}
.z-desc {{
  margin-top: 10px;
  font-size: 21px;
  line-height: 1.5;
  color: #52525B;
}}
.z-tags {{
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}}
.z-tags span {{
  background: #F4F4F5;
  color: #27272A;
  font-size: 18px;
  font-weight: 700;
  padding: 6px 14px;
  border-radius: 10px;
}}
.z-mock {{
  width: 246px;
  flex-shrink: 0;
  border-radius: 22px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}}
.m1 {{ background: linear-gradient(145deg, #18130F, #2E1F14); color: #FEF3C7; }}
.m2 {{ background: linear-gradient(145deg, #1E1B4B, #312E81); color: #E0E7FF; }}
.m3 {{ background: linear-gradient(145deg, #064E3B, #047857); color: #ECFDF5; }}
.m-head {{
  font-size: 17px;
  font-weight: 800;
  opacity: 0.85;
}}
.m-big {{
  font-size: 30px;
  font-weight: 900;
  line-height: 1.25;
  margin: 10px 0;
}}
.m-bar {{
  background: rgba(255,255,255,0.16);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 16px;
  font-weight: 700;
  white-space: nowrap;
  text-align: center;
}}
.value-strip {{
  margin-top: 36px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}}
.v-item {{
  background: #18181B;
  color: #FAFAFA;
  border-radius: 22px;
  padding: 26px 20px;
  text-align: center;
}}
.v-item strong {{
  display: block;
  font-size: 24px;
  color: #FBBF24;
  margin-bottom: 4px;
}}
.v-item span {{
  font-size: 18px;
  color: #D4D4D8;
}}
.footer {{
  margin-top: 24px;
  background: #FFFFFF;
  border: 2px solid #E4E4E7;
  border-radius: 30px;
  padding: 24px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}}
.f-info {{
  flex: 1;
}}
.f-name {{
  font-size: 29px;
  font-weight: 900;
  color: #09090B;
}}
.f-sub {{
  margin-top: 8px;
  font-size: 20px;
  color: #52525B;
  line-height: 1.48;
}}
.f-tel {{
  margin-top: 10px;
  font-size: 21px;
  font-weight: 800;
  color: #B45309;
}}
.qr-pair {{
  display: flex;
  gap: 16px;
}}
.qr-box {{
  width: 168px;
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 18px;
  padding: 9px;
  text-align: center;
}}
.qr-box img {{
  width: 146px;
  height: 146px;
  border-radius: 8px;
  margin: 0 auto;
}}
.qr-box div {{
  margin-top: 6px;
  font-size: 16px;
  font-weight: 800;
  color: #18181B;
}}
</style>
</head>
<body>
<div class="poster">
  <div>
    <div class="header-bar">
      <div class="brand-chip">
        <img src="{assets['logo']}" alt="logo"/>
        <span>{esc(b['institutionName'])} · 家长省心陪伴套装</span>
      </div>
      <div class="tag-clean">一个账号 · 全站打通 · 零弹窗广告</div>
    </div>

    <div class="title-block">
      <div class="eyebrow">艺术特长 + 文化课辅学 · 分区清晰不杂乱</div>
      <h1 class="main-title serif">一个账号，同时搞定<br/><span class="hl">吉他陪练</span> 与 <span class="hl">语数英辅导</span></h1>
      <p class="lead">告别手机里装十几个杂乱学习软件，练琴、讲题、背单词三套独立专区一次配齐</p>
    </div>

    <div class="zones">
      <div class="zone-card zone-1">
        <div class="z-body">
          <span class="z-pill p1">独立专区 01 · 音乐特长</span>
          <div class="z-title">指板光 · 吉他智能陪练</div>
          <p class="z-desc">实时发光指板提示按弦、麦克风音准检测、108 首教学曲库与老师班级作业打卡，每天 15 分钟练琴进度家长看得见。</p>
          <div class="z-tags"><span>发光跟弹</span><span>专业调音</span><span>作业打卡</span></div>
        </div>
        <div class="z-mock m1">
          <div class="m-head">今日练琴进度</div>
          <div class="m-big">C → Am → F<br/>实时亮灯</div>
          <div class="m-bar">已打卡 15 分钟 ✓</div>
        </div>
      </div>

      <div class="zone-card zone-2">
        <div class="z-body">
          <span class="z-pill p2">独立专区 02 · 全科辅学</span>
          <div class="z-title">AI 互动白板 · 拍照分步讲题</div>
          <p class="z-desc">数学几何、物理受力、语文阅读、英语语法拍张照即可生成清晰黑板板书，一步步拆透解题思路，辅导作业不费妈。</p>
          <div class="z-tags"><span>拍照识题</span><span>板书推演</span><span>小学至高中</span></div>
        </div>
        <div class="z-mock m2">
          <div class="m-head">AI 黑板精讲</div>
          <div class="m-big">思路拆解<br/>分步板书</div>
          <div class="m-bar">数 / 理 / 化 / 语 / 英</div>
        </div>
      </div>

      <div class="zone-card zone-3">
        <div class="z-body">
          <span class="z-pill p3">独立专区 03 · 英语提分</span>
          <div class="z-title">《词海擂台》英语单词闯关 PK</div>
          <p class="z-desc">同步小初高课标与考纲词汇，把枯燥背单词做成 60 秒竞技对战与错词本复习，孩子主动抢着背单词。</p>
          <div class="z-tags"><span>课标同步</span><span>对战闯关</span><span>错词巩固</span></div>
        </div>
        <div class="z-mock m3">
          <div class="m-head">词海擂台 PK</div>
          <div class="m-big">12 连击<br/>今日 +40 词</div>
          <div class="m-bar">小学 / 初中 / 高中词库</div>
        </div>
      </div>
    </div>

    <div class="value-strip">
      <div class="v-item"><strong>统一实名邮箱登录</strong><span>安全防误充、无不良弹窗</span></div>
      <div class="v-item"><strong>三区清晰隔离</strong><span>练琴不走神、学习高专注</span></div>
      <div class="v-item"><strong>线下老师托底</strong><span>临城门店真实师资长期陪伴</span></div>
    </div>
  </div>

  <div class="footer">
    <div class="f-info">
      <div class="f-name">{esc(b['fullLocation'])}</div>
      <div class="f-sub">同一账号畅用《指板光》与《词海擂台》<br/>家长体验或预约线下吉他试听请联系{esc(b['teacherName'])}</div>
      <div class="f-tel">电话：{esc(b['phone'])} &nbsp;·&nbsp; 微信：{esc(b['wechatId'])}</div>
    </div>
    <div class="qr-pair">
      <div class="qr-box">
        <img class="qr-img" src="{assets['qr_app']}" alt="App QR"/>
        <div>打开《指板光》全站</div>
      </div>
      <div class="qr-box">
        <img class="qr-img" src="{assets['qr_wordpk']}" alt="Word PK QR"/>
        <div>直达《词海擂台》</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def build_poster_04_b2b_whitelabel(cfg: dict[str, Any], assets: dict[str, str]) -> str:
    b = cfg["brand"]
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<style>
{base_css(1080, 1920)}
.poster {{
  background:
    radial-gradient(860px 560px at 50% 24%, rgba(99,102,241,0.22), transparent 64%),
    radial-gradient(760px 500px at 86% 8%, rgba(245,158,11,0.20), transparent 62%),
    radial-gradient(640px 440px at 14% 72%, rgba(16,185,129,0.14), transparent 62%),
    linear-gradient(170deg, #060913 0%, #0D1324 55%, #090D18 100%);
  color: #F8FAFC;
  padding: 54px 54px 48px;
}}
.top-bar {{
  display: flex;
  align-items: center;
  justify-content: space-between;
}}
.b2b-pill {{
  background: rgba(251,191,36,0.14);
  border: 1px solid rgba(251,191,36,0.45);
  color: #FDE68A;
  font-size: 20px;
  font-weight: 800;
  padding: 10px 22px;
  border-radius: 999px;
  letter-spacing: 1px;
}}
.fast-pill {{
  background: rgba(16,185,129,0.16);
  border: 1px solid rgba(16,185,129,0.45);
  color: #6EE7B7;
  font-size: 20px;
  font-weight: 800;
  padding: 10px 20px;
  border-radius: 999px;
}}
.hero-head {{
  margin-top: 36px;
  text-align: center;
}}
.hero-kicker {{
  font-size: 22px;
  color: #A5B4FC;
  font-weight: 700;
  letter-spacing: 3px;
}}
.hero-title {{
  margin-top: 12px;
  font-size: 72px;
  line-height: 1.15;
  font-weight: 900;
}}
.hero-title .gold {{
  background: linear-gradient(90deg, #FEF08A, #F59E0B, #FB923C);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}}
.hero-sub {{
  margin-top: 14px;
  font-size: 25px;
  color: #CBD5E1;
  line-height: 1.48;
}}
.showcase-stage {{
  margin-top: 38px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 34px;
  padding: 34px 28px 28px;
}}
.phones-row {{
  display: grid;
  grid-template-columns: 1fr 1.16fr 1fr;
  gap: 18px;
  align-items: end;
}}
.phone {{
  border-radius: 30px;
  padding: 22px 18px 20px;
  border: 2px solid rgba(255,255,255,0.18);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
}}
.phone::before {{
  content: "";
  display: block;
  width: 58px;
  height: 6px;
  border-radius: 999px;
  background: rgba(255,255,255,0.22);
  margin: 0 auto 12px;
}}
.p-left {{
  height: 332px;
  background: linear-gradient(160deg, #064E3B, #0F172A);
  border-color: rgba(52,211,153,0.48);
}}
.p-center {{
  height: 372px;
  background: linear-gradient(160deg, #3B220B, #111827);
  border-color: rgba(251,191,36,0.72);
  box-shadow: 0 20px 50px rgba(245,158,11,0.22);
}}
.p-right {{
  height: 332px;
  background: linear-gradient(160deg, #1E1B4B, #0F172A);
  border-color: rgba(129,140,248,0.52);
}}
.ph-tag {{
  font-size: 16px;
  font-weight: 800;
  padding: 5px 12px;
  border-radius: 999px;
  width: fit-content;
}}
.t-em {{ background: rgba(16,185,129,0.22); color: #6EE7B7; }}
.t-gd {{ background: rgba(245,158,11,0.25); color: #FDE68A; }}
.t-in {{ background: rgba(99,102,241,0.25); color: #C7D2FE; }}
.ph-name {{
  font-size: 25px;
  font-weight: 900;
  margin-top: 12px;
  line-height: 1.25;
}}
.ph-list {{
  list-style: none;
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 18px;
  color: #E2E8F0;
}}
.ph-foot {{
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid rgba(255,255,255,0.14);
  font-size: 17px;
  font-weight: 700;
  color: #FDE68A;
}}
.engine-bar {{
  margin-top: 24px;
  background: linear-gradient(90deg, rgba(245,158,11,0.20), rgba(99,102,241,0.20), rgba(16,185,129,0.20));
  border: 1px solid rgba(251,191,36,0.42);
  border-radius: 18px;
  padding: 16px 20px;
  text-align: center;
  font-size: 21px;
  font-weight: 800;
  color: #FEF3C7;
}}
.caps-grid {{
  margin-top: 34px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22px;
}}
.cap-card {{
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 24px;
  padding: 26px 26px;
}}
.cap-h {{
  font-size: 25px;
  font-weight: 900;
  color: #FDE68A;
  margin-bottom: 8px;
}}
.cap-p {{
  font-size: 19px;
  line-height: 1.5;
  color: #CBD5E1;
}}
.tiers {{
  margin-top: 32px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
}}
.tier {{
  background: rgba(15,23,42,0.85);
  border: 1.5px solid rgba(255,255,255,0.14);
  border-radius: 22px;
  padding: 24px 20px;
}}
.tier.pop {{
  border-color: #F59E0B;
  background: linear-gradient(160deg, rgba(245,158,11,0.18), rgba(15,23,42,0.92));
}}
.tier-k {{
  font-size: 17px;
  font-weight: 800;
  color: #FBBF24;
}}
.tier-n {{
  margin-top: 6px;
  font-size: 24px;
  font-weight: 900;
  color: #FFFFFF;
}}
.tier-d {{
  margin-top: 8px;
  font-size: 17px;
  line-height: 1.45;
  color: #CBD5E1;
}}
.footer {{
  margin-top: 24px;
  background: #FFFFFF;
  color: #0F172A;
  border-radius: 30px;
  padding: 24px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}}
.f-left {{ flex: 1; }}
.f-h {{
  font-size: 29px;
  font-weight: 900;
  color: #0F172A;
}}
.f-p {{
  margin-top: 8px;
  font-size: 20px;
  color: #475569;
  line-height: 1.48;
}}
.f-c {{
  margin-top: 10px;
  font-size: 22px;
  font-weight: 800;
  color: #B45309;
}}
.qr-group {{ display: flex; gap: 16px; }}
.qr-box {{
  width: 168px;
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 18px;
  padding: 9px;
  text-align: center;
}}
.qr-box img {{
  width: 146px;
  height: 146px;
  border-radius: 8px;
  margin: 0 auto;
}}
.qr-box div {{
  margin-top: 6px;
  font-size: 16px;
  font-weight: 800;
  color: #0F172A;
}}
</style>
</head>
<body>
<div class="poster">
  <div>
    <div class="top-bar">
      <span class="b2b-pill">教培机构白标定制 · OEM 合作方案</span>
      <span class="fast-pill">0 抽成 · 最快 3 天交付</span>
    </div>

    <div class="hero-head">
      <div class="hero-kicker">琴行 · 音乐工作室 · 艺术培训 · 文化课辅导</div>
      <h1 class="hero-title serif">拥有属于你机构的<br/><span class="gold">独立品牌教学 App</span></h1>
      <p class="hero-sub">换上你的 Logo、域名、课程与收款码 · 学员沉淀在你自己手里 · 永久告别平台抽成</p>
    </div>

    <div class="showcase-stage">
      <div class="phones-row">
        <div class="phone p-left">
          <div>
            <span class="ph-tag t-em">方案 A · 琴行专属版</span>
            <div class="ph-name">XX 琴行<br/>智能陪练 App</div>
            <ul class="ph-list">
              <li>✓ 发光指板 + 调音器</li>
              <li>✓ 本店专属教材曲库</li>
              <li>✓ 选琴预约 / 验琴引流</li>
            </ul>
          </div>
          <div class="ph-foot">适合：琴行 / 吉他工作室</div>
        </div>

        <div class="phone p-center">
          <div>
            <span class="ph-tag t-gd">方案 B · 样板旗舰版</span>
            <div class="ph-name">{esc(b['institutionName'])}<br/>全能教学平台</div>
            <ul class="ph-list">
              <li>✓ 音乐陪练 + 作业督学</li>
              <li>✓ 0 抽成购课 + 推荐返佣</li>
              <li>✓ AI 白板讲题 + 单词 PK</li>
              <li>✓ 独立老师核销后台</li>
            </ul>
          </div>
          <div class="ph-foot">已跑通实盘 · 扫码可真机体验</div>
        </div>

        <div class="phone p-right">
          <div>
            <span class="ph-tag t-in">方案 C · 文化督学版</span>
            <div class="ph-name">XX 学堂<br/>AI 辅学督学端</div>
            <ul class="ph-list">
              <li>✓ AI 互动黑板拍照讲题</li>
              <li>✓ 词海擂台英语单词 PK</li>
              <li>✓ 班级作业 + 续费裂变</li>
            </ul>
          </div>
          <div class="ph-foot">适合：文化课 / 托管 / 素养班</div>
        </div>
      </div>
      <div class="engine-bar">同一套云端成熟底座 → 按机构类型自由插拔模块 → 输出独立域名 + 独立正式签名安装包</div>
    </div>

    <div class="caps-grid">
      <div class="cap-card">
        <div class="cap-h">100% 机构自有品牌</div>
        <p class="cap-p">定制机构名称、App 图标、主题配色、独立域名与专属安卓正式签名 APK（支持永久覆盖升级）。</p>
      </div>
      <div class="cap-card">
        <div class="cap-h">0 抽成收款 + 老师独立后台</div>
        <p class="cap-p">直连机构微信/支付宝收款码，学费 100% 进自己腰包；独立后台一键核销开课、管学员与作业。</p>
      </div>
      <div class="cap-card">
        <div class="cap-h">内置老带新转介绍引擎</div>
        <p class="cap-p">合规一级返佣与积分系统，每门课自由设定抽成比例，让老学员家长自动帮你做口碑裂变。</p>
      </div>
      <div class="cap-card">
        <div class="cap-h">边缘云架构 · 极低运维成本</div>
        <p class="cap-p">基于全球边缘节点 + 无服务器数据库，无需昂贵自建机房，小而美机构也能用得起顶级系统。</p>
      </div>
    </div>

    <div class="tiers">
      <div class="tier">
        <div class="tier-k">轻享启动</div>
        <div class="tier-n">品牌 SaaS 版</div>
        <div class="tier-d">独立子域 + 换装品牌与收款码 + 老师后台，3 天极速上线。</div>
      </div>
      <div class="tier pop">
        <div class="tier-k">最受欢迎</div>
        <div class="tier-n">独立品牌全端版</div>
        <div class="tier-d">独立域名 + 独立数据库 + 专属安卓正式签名包 + 赠送全套招生海报。</div>
      </div>
      <div class="tier">
        <div class="tier-k">连锁机构</div>
        <div class="tier-n">私有部署定制版</div>
        <div class="tier-d">全量代码与云账号移交、多校区权限、按教研需求深度定制模块。</div>
      </div>
    </div>
  </div>

  <div class="footer">
    <div class="f-left">
      <div class="f-h">{esc(cfg['b2b']['partnerTitle'])}</div>
      <div class="f-p">欢迎全国琴行、音乐工作室与教培机构咨询演示</div>
      <div class="f-c">合作专线：{esc(b['phone'])}（{esc(b['teacherName'])}）<br/>官方微信：{esc(b['wechatId'])}</div>
    </div>
    <div class="qr-group">
      <div class="qr-box">
        <img class="qr-img" src="{assets['qr_app']}" alt="Demo QR"/>
        <div>扫码体验实盘演示</div>
      </div>
      <div class="qr-box">
        <img class="qr-img" src="{assets['wechat_qr']}" alt="WeChat QR"/>
        <div>加微信领报价方案</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def build_poster_05_b2b_landscape(cfg: dict[str, Any], assets: dict[str, str]) -> str:
    b = cfg["brand"]
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<style>
{base_css(1920, 1080)}
.poster {{
  background:
    radial-gradient(960px 680px at 78% 18%, rgba(245,158,11,0.18), transparent 62%),
    radial-gradient(840px 620px at 18% 82%, rgba(99,102,241,0.18), transparent 62%),
    linear-gradient(135deg, #070A14 0%, #0E1528 55%, #111827 100%);
  color: #F8FAFC;
  padding: 58px 66px 52px;
  display: grid;
  grid-template-columns: 0.94fr 1.06fr;
  gap: 54px;
  align-items: stretch;
}}
.left-col {{
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}}
.badge-row {{
  display: flex;
  align-items: center;
  gap: 14px;
}}
.brand-chip {{
  display: inline-flex;
  align-items: center;
  gap: 12px;
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(251,191,36,0.4);
  padding: 10px 20px 10px 10px;
  border-radius: 999px;
  font-size: 20px;
  font-weight: 800;
  color: #FEF3C7;
}}
.brand-chip img {{
  width: 36px;
  height: 36px;
  border-radius: 10px;
}}
.pill-tag {{
  background: rgba(16,185,129,0.18);
  border: 1px solid rgba(16,185,129,0.45);
  color: #6EE7B7;
  font-size: 19px;
  font-weight: 800;
  padding: 10px 18px;
  border-radius: 999px;
}}
.h1 {{
  margin-top: 28px;
  font-size: 66px;
  line-height: 1.16;
  font-weight: 900;
}}
.h1 .gold {{
  background: linear-gradient(90deg, #FEF08A, #F59E0B, #FB923C);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}}
.lead {{
  margin-top: 20px;
  font-size: 24px;
  line-height: 1.55;
  color: #CBD5E1;
}}
.kpi-row {{
  margin-top: 30px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}}
.kpi {{
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 22px;
  padding: 20px 18px;
}}
.kpi strong {{
  display: block;
  font-size: 38px;
  font-weight: 900;
  color: #FBBF24;
}}
.kpi span {{
  display: block;
  margin-top: 6px;
  font-size: 18px;
  color: #CBD5E1;
}}
.deliver-strip {{
  margin-top: 26px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(251,191,36,0.34);
  border-radius: 24px;
  padding: 22px 24px;
}}
.deliver-head {{
  font-size: 19px;
  font-weight: 800;
  color: #FDE68A;
  margin-bottom: 14px;
  letter-spacing: 1px;
}}
.deliver-steps {{
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}}
.d-step {{
  background: rgba(15,23,42,0.75);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 16px;
  padding: 14px 14px;
}}
.d-step strong {{
  display: block;
  font-size: 19px;
  color: #FFFFFF;
  margin-bottom: 4px;
}}
.d-step span {{
  font-size: 15px;
  color: #94A3B8;
  line-height: 1.4;
  display: block;
}}
.contact-card {{
  margin-top: 28px;
  background: rgba(255,255,255,0.96);
  color: #0F172A;
  border-radius: 28px;
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}}
.cc-text {{
  flex: 1;
}}
.cc-h {{
  font-size: 25px;
  font-weight: 900;
}}
.cc-p {{
  margin-top: 6px;
  font-size: 19px;
  color: #475569;
  line-height: 1.45;
}}
.cc-tel {{
  margin-top: 8px;
  font-size: 21px;
  font-weight: 800;
  color: #B45309;
}}
.cc-qrs {{
  display: flex;
  gap: 14px;
}}
.cc-qr {{
  width: 136px;
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 16px;
  padding: 7px;
  text-align: center;
}}
.cc-qr img {{
  width: 118px;
  height: 118px;
  border-radius: 6px;
  margin: 0 auto;
}}
.cc-qr div {{
  margin-top: 5px;
  font-size: 14px;
  font-weight: 800;
  color: #0F172A;
}}
.right-col {{
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 34px;
  padding: 32px 34px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}}
.layer {{
  background: rgba(15,23,42,0.82);
  border: 1.5px solid rgba(255,255,255,0.12);
  border-radius: 24px;
  padding: 22px 24px;
}}
.layer-gold {{ border-color: rgba(251,191,36,0.48); }}
.layer-indigo {{ border-color: rgba(129,140,248,0.48); }}
.layer-emerald {{ border-color: rgba(52,211,153,0.48); }}
.l-head {{
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}}
.l-title {{
  font-size: 24px;
  font-weight: 900;
  color: #FFFFFF;
}}
.l-tag {{
  font-size: 16px;
  font-weight: 800;
  padding: 5px 14px;
  border-radius: 999px;
}}
.tg-g {{ background: rgba(245,158,11,0.22); color: #FDE68A; }}
.tg-i {{ background: rgba(99,102,241,0.24); color: #C7D2FE; }}
.tg-e {{ background: rgba(16,185,129,0.22); color: #6EE7B7; }}
.chip-grid {{
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}}
.chip {{
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.10);
  border-radius: 14px;
  padding: 12px 14px;
}}
.chip strong {{
  display: block;
  font-size: 19px;
  color: #F8FAFC;
  margin-bottom: 4px;
}}
.chip span {{
  font-size: 16px;
  color: #94A3B8;
  line-height: 1.38;
  display: block;
}}
.matrix-grid {{
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}}
.m-col {{
  background: rgba(255,255,255,0.05);
  border-radius: 16px;
  padding: 16px 16px;
}}
.m-col h4 {{
  font-size: 20px;
  font-weight: 900;
  margin-bottom: 8px;
}}
.m-col.c1 h4 {{ color: #FDE68A; }}
.m-col.c2 h4 {{ color: #6EE7B7; }}
.m-col.c3 h4 {{ color: #C7D2FE; }}
.m-col p {{
  font-size: 16px;
  line-height: 1.5;
  color: #CBD5E1;
}}
.flow-arrow {{
  text-align: center;
  font-size: 18px;
  font-weight: 800;
  color: #FBBF24;
  letter-spacing: 2px;
  padding: 4px 0;
}}
</style>
</head>
<body>
<div class="poster">
  <div class="left-col">
    <div>
      <div class="badge-row">
        <div class="brand-chip">
          <img src="{assets['logo']}" alt="logo"/>
          <span>{esc(b['institutionName'])} · 教培白标输出方案</span>
        </div>
        <span class="pill-tag">可复制 · 零抽成</span>
      </div>

      <h1 class="h1 serif">一套教培数字化底座<br/><span class="gold">批量输出机构专属 App</span></h1>
      <p class="lead">从单个琴行实盘打磨出的全栈教培系统：支持一键换装品牌、按机构业态自由组合模块、独立收款零扣率、3 天交付全端可用产品。</p>

      <div class="kpi-row">
        <div class="kpi"><strong>0%</strong><span>平台学费抽成<br/>直扫机构收款码</span></div>
        <div class="kpi"><strong>3 天</strong><span>最快完成换牌<br/>域名与安装包交付</span></div>
        <div class="kpi"><strong>全端</strong><span>Web + 正式签名<br/>Android + iOS</span></div>
      </div>

      <div class="deliver-strip">
        <div class="deliver-head">3 天标准化交付流程 · 签约即启动</div>
        <div class="deliver-steps">
          <div class="d-step"><strong>Day 1 采资料</strong><span>确认品牌、配色与收款码</span></div>
          <div class="d-step"><strong>Day 2 建云端</strong><span>独立建库、绑域名与课程初始化</span></div>
          <div class="d-step"><strong>Day 3 交全端</strong><span>发正式签名包 + 赠 5 张机构海报</span></div>
        </div>
      </div>
    </div>

    <div class="contact-card">
      <div class="cc-text">
        <div class="cc-h">{esc(b['institutionName'])} · 样板机构实盘验证</div>
        <div class="cc-p">支持品牌 SaaS 租用 / 独立全端部署 / 源码买断</div>
        <div class="cc-tel">电话：{esc(b['phone'])}（{esc(b['teacherName'])}）<br/>微信：{esc(b['wechatId'])}</div>
      </div>
      <div class="cc-qrs">
        <div class="cc-qr">
          <img class="qr-img" src="{assets['qr_app']}" alt="Demo QR"/>
          <div>体验线上演示版</div>
        </div>
        <div class="cc-qr">
          <img class="qr-img" src="{assets['wechat_qr']}" alt="WeChat QR"/>
          <div>加微信洽谈合作</div>
        </div>
      </div>
    </div>
  </div>

  <div class="right-col">
    <div class="layer layer-gold">
      <div class="l-head">
        <span class="l-title">01 · 品牌换装与独立客户端层</span>
        <span class="l-tag tg-g">1 份配置一键替换</span>
      </div>
      <div class="chip-grid">
        <div class="chip"><strong>品牌视觉换肤</strong><span>机构名称、Logo、主色板与 5 张专属宣传海报自动生成</span></div>
        <div class="chip"><strong>独立域名与签名</strong><span>专属访问域名 + 30 年独立安卓 Release 签名证书</span></div>
        <div class="chip"><strong>独立数据与收款</strong><span>独立云数据库隔离 + 绑定机构自己的微信/支付宝码</span></div>
      </div>
    </div>

    <div class="flow-arrow">▼ &nbsp; 模块化乐高式拼装 · 按需开启关闭 &nbsp; ▼</div>

    <div class="layer layer-indigo">
      <div class="l-head">
        <span class="l-title">02 · 核心可插拔业务模块层</span>
        <span class="l-tag tg-i">多模块自由插拔</span>
      </div>
      <div class="chip-grid">
        <div class="chip"><strong>智能乐器陪练</strong><span>发光指板、YIN 调音、108 曲库、拍谱拆解、作业督学</span></div>
        <div class="chip"><strong>0 抽成购课与返佣</strong><span>课程上架、扫码直付、一级推荐返佣/积分与提现核销</span></div>
        <div class="chip"><strong>AI 白板 + 词海 PK</strong><span>K12 拍照黑板讲题 + 英语课标单词竞技对战</span></div>
      </div>
    </div>

    <div class="flow-arrow">▼ &nbsp; 精准匹配不同类型教培机构 &nbsp; ▼</div>

    <div class="layer layer-emerald">
      <div class="l-head">
        <span class="l-title">03 · 三类典型教培机构输出模板</span>
        <span class="l-tag tg-e">拿来即用</span>
      </div>
      <div class="matrix-grid">
        <div class="m-col c1">
          <h4>琴行 / 音乐工作室</h4>
          <p>开启：吉他陪练 + 本店曲库 + 选琴验琴预约 + 0 抽成购课返佣 + 独立老师后台。</p>
        </div>
        <div class="m-col c2">
          <h4>综合素质 / 县域教培</h4>
          <p>开启：全套艺术陪练 + AI 互动黑板 + 词海单词 PK + 老带新转介绍裂变体系。</p>
        </div>
        <div class="m-col c3">
          <h4>文化课 / 英语 / 托管班</h4>
          <p>隐藏乐器入口，主推：AI 拍照白板讲题 + 词海擂台背词 + 作业打卡 + 续费裂变。</p>
        </div>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Render FretGlow white-label marketing posters.")
    parser.add_argument("--config", default=str(BASE_DIR / "brand-kit.json"), help="Path to brand-kit.json")
    parser.add_argument("--out", default=str(BASE_DIR / "out"), help="Output directory for PNG & HTML")
    parser.add_argument("--scale", type=float, default=1.5, help="Device scale factor (1.5 = 1620x2880)")
    args = parser.parse_args()

    cfg_path = Path(args.config).resolve()
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    html_dir = out_dir / "html"
    html_dir.mkdir(parents=True, exist_ok=True)

    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    b = cfg["brand"]

    logo_path = (cfg_path.parent / b["logoPath"]).resolve()
    wechat_qr_path = (cfg_path.parent / b["wechatQrPath"]).resolve()

    assets = {
        "logo": b64_file(logo_path),
        "wechat_qr": b64_file(wechat_qr_path),
        "qr_app": make_qr_data_uri(b["appUrl"]),
        "qr_download": make_qr_data_uri(b["downloadUrl"]),
        "qr_courses": make_qr_data_uri(b["appUrl"].rstrip("/") + "/courses"),
        "qr_wordpk": make_qr_data_uri(b["wordPkUrl"]),
    }

    jobs = [
        ("01_student_main_poster", 1080, 1920, build_poster_01_student_main(cfg, assets)),
        ("02_referral_fission_poster", 1080, 1920, build_poster_02_referral_fission(cfg, assets)),
        ("03_parent_allinone_poster", 1080, 1920, build_poster_03_parent_allinone(cfg, assets)),
        ("04_b2b_whitelabel_poster", 1080, 1920, build_poster_04_b2b_whitelabel(cfg, assets)),
        ("05_b2b_architecture_landscape", 1920, 1080, build_poster_05_b2b_landscape(cfg, assets)),
    ]

    with sync_playwright() as p:
        browser = None
        for launch_kwargs in (
            {"channel": "chrome", "headless": True},
            {"channel": "msedge", "headless": True},
            {"headless": True},
        ):
            try:
                browser = p.chromium.launch(**launch_kwargs)
                break
            except Exception:
                continue
        if browser is None:
            raise RuntimeError("No Chromium/Chrome/Edge executable found for Playwright.")
        for name, width, height, markup in jobs:
            html_file = html_dir / f"{name}.html"
            html_file.write_text(markup, encoding="utf-8")
            png_file = out_dir / f"{name}.png"

            ctx = browser.new_context(
                viewport={"width": width, "height": height},
                device_scale_factor=args.scale,
            )
            page = ctx.new_page()
            page.set_content(markup, wait_until="load")
            page.evaluate("() => document.fonts.ready")
            overflow = page.evaluate(
                """() => {
                    const el = document.querySelector('.poster');
                    return {
                        scrollH: el.scrollHeight,
                        clientH: el.clientHeight,
                        scrollW: el.scrollWidth,
                        clientW: el.clientWidth,
                        overflowY: el.scrollHeight - el.clientHeight,
                        overflowX: el.scrollWidth - el.clientWidth
                    };
                }"""
            )
            page.screenshot(path=str(png_file), full_page=False)
            ctx.close()
            size_kb = png_file.stat().st_size / 1024
            print(
                f"[OK] {name}.png ({int(width * args.scale)}x{int(height * args.scale)}, "
                f"{size_kb:.1f} KB) overflow={overflow}"
            )
        browser.close()


if __name__ == "__main__":
    main()
