#!/usr/bin/env python3
"""Render docs/demo.gif from the REAL ghostenv CLI output on examples/demo.

Requires: pip install pillow   (and node on PATH)
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "demo.gif"
W, H = 960, 540

BG = (13, 17, 23)
WINDOW = (22, 27, 34)
BAR = (33, 38, 45)
FG = (201, 209, 217)
DIM = (125, 133, 144)
WHITE = (255, 255, 255)
PROMPT = (88, 166, 255)
RED = (255, 123, 114)
YELLOW = (227, 179, 65)
GREEN = (63, 185, 80)

MONO = [
    "DejaVuSansMono.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    "C:/Windows/Fonts/consola.ttf",
]
MONO_BOLD = [
    "DejaVuSansMono-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/System/Library/Fonts/Menlo.ttc",
    "C:/Windows/Fonts/consolab.ttf",
]


def load_font(candidates, size):
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


F_MONO = load_font(MONO, 18)
F_SUB = load_font(MONO, 26)
F_BIG = load_font(MONO_BOLD, 40)
F_TITLE = load_font(MONO_BOLD, 58)


def new_frame():
    img = Image.new("RGB", (W, H), BG)
    return img, ImageDraw.Draw(img)


def centered(draw, text, font, y, color):
    w = draw.textlength(text, font=font)
    draw.text(((W - w) / 2, y), text, font=font, fill=color)


def run_cli():
    cli = ROOT / "bin" / "ghostenv.js"
    demo = ROOT / "examples" / "demo"
    res = subprocess.run(["node", str(cli), str(demo)], capture_output=True, text=True)
    if res.returncode not in (0, 1):
        sys.exit(f"ghostenv failed:\n{res.stderr}")
    return res.stdout.splitlines()


def colorize(lines):
    section = FG
    out = []
    for line in lines:
        if not line.strip():
            out.append(("", FG))
        elif line.startswith("✖"):
            section = RED
            out.append((line, RED))
        elif line.startswith("⚠"):
            section = YELLOW
            out.append((line, YELLOW))
        elif line.startswith("✔"):
            section = GREEN
            out.append((line, GREEN))
        elif line.startswith("  ") and section != FG:
            out.append((line, section))
        else:
            out.append((line, FG))
    return out


def window(lines):
    img, d = new_frame()
    d.rounded_rectangle((40, 40, W - 40, H - 40), radius=14, fill=WINDOW)
    d.rounded_rectangle((40, 40, W - 40, 84), radius=14, fill=BAR)
    d.rectangle((40, 70, W - 40, 84), fill=BAR)
    for i, color in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse((64 + i * 24, 54, 78 + i * 24, 68), fill=color)
    d.text((W / 2 - 70, 52), "~/demo-project", font=F_MONO, fill=DIM)
    y = 108
    for text, color in lines:
        d.text((70, y), text, font=F_MONO, fill=color)
        y += 28
    return img


def build_frames():
    frames = []

    img, d = new_frame()
    centered(d, "Works on my machine.", F_TITLE, 200, WHITE)
    frames.append((img, 1500))

    img, d = new_frame()
    centered(d, "Works on my machine.", F_TITLE, 170, WHITE)
    centered(d, "Crashes on yours.", F_TITLE, 270, RED)
    frames.append((img, 2000))

    cmd = "npx ghostenv"
    history = []
    for i in range(1, len(cmd) + 1):
        frames.append((window(history + [("$ " + cmd[:i] + "█", PROMPT)]), 90))
    history.append(("$ " + cmd, PROMPT))
    frames.append((window(history), 400))

    out = colorize(run_cli())
    for i in range(1, len(out)):
        frames.append((window(history + out[:i]), 160))
    frames.append((window(history + out), 3000))

    img, d = new_frame()
    centered(d, "ghostenv", F_TITLE, 170, WHITE)
    centered(d, "Find the env vars your docs forget.", F_SUB, 270, DIM)
    centered(d, "$ npx ghostenv", F_BIG, 340, PROMPT)
    frames.append((img, 3000))

    return frames


def main():
    frames = build_frames()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    images = [img for img, _ in frames]
    durations = [ms for _, ms in frames]
    images[0].save(
        OUT,
        save_all=True,
        append_images=images[1:],
        duration=durations,
        loop=0,
        optimize=True,
    )
    print(f"Wrote {OUT} ({len(frames)} frames)")


if __name__ == "__main__":
    main()
