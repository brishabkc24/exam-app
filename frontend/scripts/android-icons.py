"""Draws the app's launcher icons and splash screens into the Android project.

Run it again after `npx cap add android`, or after changing the mark:

    python scripts/android-icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

RES = Path(__file__).resolve().parent.parent / "android" / "app" / "src" / "main" / "res"
INK, PAPER, GREEN = (15, 15, 20), (247, 245, 240), (31, 122, 63)
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def mark(draw: ImageDraw.ImageDraw, left: float, top: float, size: float) -> None:
    """The mark on a 64-unit grid: a paper T with one green answer box."""
    unit = size / 64
    box = lambda x0, y0, x1, y1: [left + x0 * unit, top + y0 * unit, left + x1 * unit, top + y1 * unit]  # noqa: E731
    draw.rectangle(box(14, 14, 50, 23), fill=PAPER)
    draw.rectangle(box(27, 23, 37, 50), fill=PAPER)
    draw.rectangle(box(42, 41, 51, 50), fill=GREEN)


def square(size: int) -> Image.Image:
    image = Image.new("RGBA", (size, size), INK + (255,))
    mark(ImageDraw.Draw(image), 0, 0, size)
    return image


def round_icon(size: int) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.ellipse([0, 0, size - 1, size - 1], fill=INK + (255,))
    inner = size * 0.72  # the mark sits inside the circle
    mark(draw, (size - inner) / 2, (size - inner) / 2, inner)
    return image


def foreground(size: int) -> Image.Image:
    """The adaptive icon's top layer: the launcher may crop all but the middle two thirds."""
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = size * 0.6
    mark(ImageDraw.Draw(image), (size - inner) / 2, (size - inner) / 2, inner)
    return image


def splash(width: int, height: int) -> Image.Image:
    image = Image.new("RGB", (width, height), PAPER)
    side = round(min(width, height) * 0.22)
    image.paste(square(side).convert("RGB"), ((width - side) // 2, (height - side) // 2))
    return image


for name, scale in DENSITIES.items():
    folder = RES / f"mipmap-{name}"
    square(round(48 * scale)).save(folder / "ic_launcher.png")
    round_icon(round(48 * scale)).save(folder / "ic_launcher_round.png")
    foreground(round(108 * scale)).save(folder / "ic_launcher_foreground.png")

(RES / "values" / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0F0F14</color>\n</resources>\n',
    encoding="utf-8",
)

for file in RES.glob("drawable*/splash.png"):
    with Image.open(file) as old:
        size = old.size
    splash(*size).save(file)

print("launcher icons and splash screens written to", RES)
