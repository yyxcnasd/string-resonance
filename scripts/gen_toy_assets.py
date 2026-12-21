"""
生成哔哩哔哩 Toy 封面（1200x900 4:3 PNG）与图标（512x512 PNG）
美学：A Dark Room 哑光黑曜石底色 + 炽白基本弦 + 钨丝琥珀光环
"""
import math
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = r"D:\Random Things\String Resonance\dist-toy-assets"
os.makedirs(OUT_DIR, exist_ok=True)

BG = (12, 11, 11)          # #0B0B0C BGR
WHITE = (245, 253, 255)    # #FFFDF5 BGR
INK = (228, 234, 236)      # #ECEAE4 BGR
ACCENT = (86, 168, 226)    # #E2A856 BGR
MUTED = (102, 107, 108)    # #6C6B66 BGR

FONT_SERIF = r"C:\Users\yyxc_\AppData\Local\Microsoft\Windows\Fonts\NotoSerifSC-VF.ttf"
FONT_SANS = r"C:\Users\yyxc_\AppData\Local\Microsoft\Windows\Fonts\NotoSansSC-VF.ttf"
FONT_MONO = r"C:\Windows\Fonts\consola.ttf"

def load_font(path, size):
    if os.path.exists(path):
        return ImageFont.truetype(path, size)
    return ImageFont.truetype(r"C:\Windows\Fonts\msyh.ttc", size)

def draw_string_glow(canvas, glow, x0, x1, cy, amp, phase, thick_core=3, thick_glow=7, n_samples=260, harmonics=3):
    xs = np.linspace(x0, x1, n_samples)
    us = (xs - x0) / (x1 - x0)
    env = np.sin(us * math.pi) ** 1.15
    # 丝带残影
    for tr in range(4, 0, -1):
        ph = phase - tr * 0.28
        ys = cy + amp * env * (0.72 * np.sin(us * math.pi + ph) + 0.24 * np.sin(us * math.pi * harmonics - ph * 1.4))
        pts = np.stack([xs, ys], axis=1).astype(np.int32)
        col = tuple(int(c * (0.28 - tr * 0.05)) for c in ACCENT)
        cv2.polylines(glow, [pts], False, col, max(1, thick_glow - tr), cv2.LINE_AA)
    # 主弦
    ys = cy + amp * env * (0.78 * np.sin(us * math.pi + phase) + 0.26 * np.sin(us * math.pi * harmonics - phase * 1.3))
    pts = np.stack([xs, ys], axis=1).astype(np.int32)
    cv2.polylines(glow, [pts], False, ACCENT, thick_glow + 3, cv2.LINE_AA)
    cv2.polylines(glow, [pts], False, WHITE, thick_core + 2, cv2.LINE_AA)
    cv2.polylines(canvas, [pts], False, WHITE, thick_core, cv2.LINE_AA)
    # 两端锚点
    for ex in (int(x0), int(x1)):
        cv2.circle(glow, (ex, int(cy)), 12, ACCENT, -1, cv2.LINE_AA)
        cv2.circle(canvas, (ex, int(cy)), 4, WHITE, -1, cv2.LINE_AA)

def add_bloom(base, glow, strength=0.82, sigma=14):
    bs = cv2.GaussianBlur(glow, (0, 0), sigmaX=sigma, sigmaY=sigma)
    bs2 = cv2.GaussianBlur(glow, (0, 0), sigmaX=sigma * 0.35, sigmaY=sigma * 0.35)
    out = base.copy()
    cv2.addWeighted(out, 1.0, bs, strength, 0.0, out)
    cv2.addWeighted(out, 1.0, bs2, strength * 0.65, 0.0, out)
    return out

def draw_text_centered(img_bgr, text, font, cx, cy, rgb, tracking=0):
    pil = Image.fromarray(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB))
    d = ImageDraw.Draw(pil)
    if tracking == 0:
        bbox = d.textbbox((0, 0), text, font=font)
        w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
        d.text((cx - w // 2, cy - h // 2 - bbox[1]), text, font=font, fill=rgb)
    else:
        widths = [d.textbbox((0, 0), ch, font=font)[2] for ch in text]
        total = sum(widths) + tracking * (len(text) - 1)
        x = cx - total // 2
        bbox = d.textbbox((0, 0), text, font=font)
        y = cy - (bbox[3] - bbox[1]) // 2 - bbox[1]
        for ch, cw in zip(text, widths):
            d.text((x, y), ch, font=font, fill=rgb)
            x += cw + tracking
    return cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)

def make_poster():
    W, H = 1200, 900
    cx, cy = W // 2, H // 2 - 18
    canvas = np.zeros((H, W, 3), dtype=np.uint8)
    glow = np.zeros((H, W, 3), dtype=np.uint8)

    # 极简外框细线与刻度
    cv2.line(canvas, (110, cy), (W - 110, cy), (44, 44, 48), 1, cv2.LINE_AA)
    for i in range(41):
        px = int(110 + (W - 220) * i / 40)
        hl = 10 if i % 10 == 0 else 4
        cv2.line(canvas, (px, cy - hl), (px, cy + hl), (60, 60, 66), 1, cv2.LINE_AA)

    # 相位同心光环（弧段暗示甜区窗口）
    cv2.circle(canvas, (cx, cy), 196, (48, 48, 54), 1, cv2.LINE_AA)
    cv2.ellipse(glow, (cx, cy), (196, 196), 0, -35, 35, ACCENT, 4, cv2.LINE_AA)
    cv2.ellipse(canvas, (cx, cy), (196, 196), 0, -35, 35, ACCENT, 2, cv2.LINE_AA)
    cv2.ellipse(glow, (cx, cy), (196, 196), 0, 145, 215, ACCENT, 4, cv2.LINE_AA)
    cv2.ellipse(canvas, (cx, cy), (196, 196), 0, 145, 215, ACCENT, 2, cv2.LINE_AA)

    # 细微 FFT 频谱针
    rng = np.random.default_rng(7)
    for i in range(28):
        px = int(190 + (W - 380) * i / 27)
        d = math.sin(i / 27 * math.pi)
        h = int((18 + rng.uniform(8, 68)) * d)
        cv2.line(glow, (px, cy - h), (px, cy + h), tuple(int(c * 0.4) for c in ACCENT), 1, cv2.LINE_AA)

    # 横向畸变光针
    cv2.line(glow, (60, cy), (W - 60, cy), (120, 195, 240), 2, cv2.LINE_AA)

    # 核心振弦
    draw_string_glow(canvas, glow, 140, W - 140, cy, 118, 0.35, thick_core=3, thick_glow=7, harmonics=3)

    # 飞溅光点
    for _ in range(26):
        ang = rng.uniform(0, math.tau)
        dist = rng.uniform(70, 290)
        sx = int(cx + math.cos(ang) * dist)
        sy = int(cy + math.sin(ang) * dist * 0.72)
        ln = rng.uniform(6, 18)
        ex = int(sx + math.cos(ang) * ln)
        ey = int(sy + math.sin(ang) * ln * 0.72)
        cv2.line(glow, (sx, sy), (ex, ey), WHITE if rng.random() > 0.45 else ACCENT, 2, cv2.LINE_AA)

    # 合成底图
    base = np.full((H, W, 3), BG, dtype=np.uint8)
    cv2.add(base, canvas, dst=base)
    img = add_bloom(base, glow, strength=0.88, sigma=18)

    # 极简排印标题
    f_title = load_font(FONT_SERIF, 76)
    f_en = load_font(FONT_MONO, 20)
    f_sub = load_font(FONT_SANS, 22)
    f_top = load_font(r"C:\Windows\Fonts\segoeui.ttf", 17)

    cv2.line(img, (cx - 210, 152), (cx + 210, 152), (76, 76, 82), 1, cv2.LINE_AA)
    cv2.line(img, (cx - 210, 790), (cx + 210, 790), (76, 76, 82), 1, cv2.LINE_AA)
    img = draw_text_centered(img, "10⁻³⁵ m  ·  STRING THEORY IDLE", f_top, cx, 116, (140, 138, 132), tracking=2)
    img = draw_text_centered(img, "振弦纪", f_title, cx, 672, (236, 234, 228), tracking=24)
    img = draw_text_centered(img, "STRING RESONANCE", f_en, cx, 738, (226, 168, 86), tracking=7)
    img = draw_text_centered(img, "极简线条  ·  从普朗克弦到十一维弦景观", f_sub, cx, 826, (160, 159, 154), tracking=2)

    out_path = os.path.join(OUT_DIR, "poster.png")
    cv2.imwrite(out_path, img)
    print("Wrote", out_path, img.shape, os.path.getsize(out_path), "bytes")

def make_icon():
    S = 512
    cx, cy = S // 2, S // 2
    canvas = np.zeros((S, S, 3), dtype=np.uint8)
    glow = np.zeros((S, S, 3), dtype=np.uint8)

    # 极简圆环 + 单根炽白正弦波 + 中央琥珀奇点
    cv2.circle(canvas, (cx, cy), 192, (58, 58, 64), 2, cv2.LINE_AA)
    cv2.ellipse(glow, (cx, cy), (192, 192), 0, -40, 40, ACCENT, 6, cv2.LINE_AA)
    cv2.ellipse(canvas, (cx, cy), (192, 192), 0, -40, 40, ACCENT, 3, cv2.LINE_AA)
    cv2.ellipse(glow, (cx, cy), (192, 192), 0, 140, 220, ACCENT, 6, cv2.LINE_AA)
    cv2.ellipse(canvas, (cx, cy), (192, 192), 0, 140, 220, ACCENT, 3, cv2.LINE_AA)

    xs = np.linspace(92, S - 92, 140)
    us = (xs - 92) / (S - 184)
    ys = cy - np.sin(us * math.tau) * 86 * np.sin(us * math.pi) ** 0.55
    pts = np.stack([xs, ys], axis=1).astype(np.int32)
    cv2.polylines(glow, [pts], False, ACCENT, 14, cv2.LINE_AA)
    cv2.polylines(glow, [pts], False, WHITE, 8, cv2.LINE_AA)
    cv2.polylines(canvas, [pts], False, WHITE, 6, cv2.LINE_AA)

    cv2.circle(glow, (cx, cy), 16, ACCENT, -1, cv2.LINE_AA)
    cv2.circle(canvas, (cx, cy), 8, ACCENT, -1, cv2.LINE_AA)
    cv2.circle(canvas, (cx, cy), 4, WHITE, -1, cv2.LINE_AA)

    base = np.full((S, S, 3), BG, dtype=np.uint8)
    cv2.add(base, canvas, dst=base)
    img = add_bloom(base, glow, strength=0.92, sigma=14)

    out_path = os.path.join(OUT_DIR, "icon.png")
    cv2.imwrite(out_path, img)
    print("Wrote", out_path, img.shape, os.path.getsize(out_path), "bytes")

if __name__ == "__main__":
    make_poster()
    make_icon()
