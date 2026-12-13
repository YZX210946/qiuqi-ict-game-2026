"""生成「求其」所需的本地图标与音效素材。

运行方式（在项目根目录）：
    python tools/generate_assets.py

产物：
    assets/icon.png                 应用图标 1024
    assets/adaptive-icon.png        Android 自适应图标前景 1024（透明）
    assets/adaptive-icon-mono.png   Android 单色图标前景 1024（透明）
    assets/splash-icon.png          启动页图标 1024（透明）
    assets/favicon.png              Web favicon 64
    assets/sounds/*.wav             四种短音效
"""

from pathlib import Path
import math
import struct
import wave

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
SOUNDS = ASSETS / "sounds"

SS = 4  # 超采样倍率
SIZE = 1024
BIG = SIZE * SS
SAMPLE_RATE = 22050

CREAM = (247, 244, 238)
CORAL = (224, 138, 114)
SAGE = (125, 155, 135)


def p(value: float) -> int:
    """1024 坐标系 -> 超采样坐标。"""
    return int(value * SS)


def downscale(img):
    return img.resize((SIZE, SIZE), Image.LANCZOS)


def ellipse(draw, cx, cy, r, fill):
    draw.ellipse([p(cx - r), p(cy - r), p(cx + r), p(cy + r)], fill=fill)


def draw_mark(size, background, scale=1.0, mono=False):
    """返回带透明通道的图标画布。"""
    img = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if background is not None:
        d.rectangle([0, 0, BIG, BIG], fill=background + (255,))
    cx, cy = 512, 512
    r = 190 * scale
    offset = 92 * scale
    color_a = (255, 255, 255) if mono else CORAL
    color_b = (255, 255, 255) if mono else SAGE
    ellipse(d, cx - offset * 0.6, cy, r, color_a)
    d.ellipse(
        [p(cx + offset - r), p(cy - r), p(cx + offset + r), p(cy + r)],
        outline=color_b + (255,),
        width=p(46 * scale),
    )
    return downscale(img)


def write_wav(name: str, notes, duration: float) -> None:
    """用正弦波 + 包络合成短促柔和的提示音。notes: (起始秒, 时长, 频率, 音量)。"""
    total = int(duration * SAMPLE_RATE)
    samples = [0.0] * total
    for start, length, frequency, amplitude in notes:
        start_index = int(start * SAMPLE_RATE)
        count = int(length * SAMPLE_RATE)
        for index in range(count):
            seconds = index / SAMPLE_RATE
            attack = min(1.0, seconds / 0.008)
            release = math.exp(-4.0 * seconds / length)
            position = start_index + index
            if position < total:
                samples[position] += (
                    math.sin(2 * math.pi * frequency * seconds) * amplitude * attack * release
                )

    frames = b"".join(
        struct.pack("<h", int(max(-1.0, min(1.0, sample)) * 32767)) for sample in samples
    )
    with wave.open(str(SOUNDS / name), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SAMPLE_RATE)
        handle.writeframes(frames)


def write_sounds() -> None:
    # 一下很轻的点击，用于拼图落位等
    write_wav("tap.wav", [(0.0, 0.06, 880.0, 0.16)], 0.08)
    # 实体按键的「咔哒」：高频瞬态 + 低频闷响
    write_wav(
        "press.wav",
        [
            (0.0, 0.03, 1900.0, 0.2),
            (0.0, 0.05, 3200.0, 0.06),
            (0.0, 0.09, 190.0, 0.14),
        ],
        0.12,
    )
    # 两枚上行音，表示「答对了」
    write_wav(
        "success.wav",
        [(0.0, 0.16, 659.25, 0.14), (0.1, 0.24, 987.77, 0.12)],
        0.36,
    )
    # 完成拼图时的四音小上行
    write_wav(
        "win.wav",
        [
            (0.0, 0.2, 523.25, 0.14),
            (0.14, 0.2, 659.25, 0.13),
            (0.28, 0.22, 783.99, 0.12),
            (0.42, 0.5, 1046.5, 0.1),
        ],
        0.95,
    )


def main():
    ASSETS.mkdir(exist_ok=True)
    SOUNDS.mkdir(exist_ok=True)

    icon = draw_mark(1024, CREAM)
    icon.save(ASSETS / "icon.png")

    adaptive = draw_mark(1024, None, scale=0.8)
    adaptive.save(ASSETS / "adaptive-icon.png")

    mono = draw_mark(1024, None, scale=0.8, mono=True)
    mono.save(ASSETS / "adaptive-icon-mono.png")

    splash = draw_mark(1024, None, scale=1.0)
    splash.save(ASSETS / "splash-icon.png")

    favicon = draw_mark(1024, CREAM).resize((64, 64), Image.LANCZOS)
    favicon.save(ASSETS / "favicon.png")

    write_sounds()
    print("assets generated")


if __name__ == "__main__":
    main()
