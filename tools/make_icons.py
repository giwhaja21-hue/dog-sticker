"""멍충 app icons: a flat ink tile with the brand glyph.

    python3 tools/make_icons.py

Needs Pillow and a Korean sans font (Noto Sans CJK KR ships with most
Linux images). Korean glyphs are rasterised once, cropped to their ink box and
centered, so the mark sits optically balanced at every size.
"""

import os

from PIL import Image, ImageDraw, ImageFont

S = 1024
INK = (16, 16, 17, 255)
WHITE = (255, 255, 255, 255)
GLYPH = "멍"

FONT_CANDIDATES = [
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
]


def load_font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit("No Korean font found — add a path to FONT_CANDIDATES.")


def glyph_layer(text=GLYPH, fs=400, weight=10):
    """White glyph on transparent, cropped to its ink box."""
    big = fs * 4
    layer = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    font = load_font(fs)
    d.text(
        (big / 2, big / 2),
        text,
        font=font,
        fill=WHITE,
        anchor="mm",
        stroke_width=weight,
        stroke_fill=WHITE,
    )
    return layer.crop(layer.getbbox())


def make(path, px, maskable=False):
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    if maskable:
        d.rectangle([0, 0, S - 1, S - 1], fill=INK)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=INK)

    glyph = glyph_layer()
    target = S * (0.52 if maskable else 0.61)
    w, h = glyph.size
    scale = min(target / w, target / h)
    glyph = glyph.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
    base.alpha_composite(glyph, ((S - glyph.width) // 2, (S - glyph.height) // 2))

    base.resize((px, px), Image.LANCZOS).save(path)
    print("wrote", path, px)


if __name__ == "__main__":
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    os.chdir(root)
    make("icons/icon-192.png", 192)
    make("icons/icon-512.png", 512)
    make("icons/icon-180.png", 180)
    make("icons/icon-maskable-512.png", 512, maskable=True)
