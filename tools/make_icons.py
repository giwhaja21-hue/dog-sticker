from PIL import Image, ImageDraw

S = 1024
INK = (17, 17, 20, 255)
WHITE = (255, 255, 255, 255)


def paw(size, scale=1.0, offset=(0, 0)):
    """White paw drawn on a transparent layer of `size` px."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = size / 2 + offset[0]
    cy = size / 2 + offset[1]

    def e(x, y, rx, ry):
        d.ellipse([cx + x * scale - rx * scale, cy + y * scale - ry * scale,
                   cx + x * scale + rx * scale, cy + y * scale + ry * scale], fill=WHITE)

    # toes
    e(-148, -96, 52, 62)
    e(-52, -158, 55, 66)
    e(58, -152, 55, 66)
    e(152, -86, 52, 62)
    # pad
    d.ellipse([cx - 128 * scale, cy - 10 * scale, cx + 128 * scale, cy + 208 * scale], fill=WHITE)
    return img


def rounded_bg(size, radius_ratio=0.225):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(size * radius_ratio)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=INK)
    return img


def make(path, px, maskable=False):
    base = rounded_bg(S) if not maskable else Image.new("RGBA", (S, S), INK)
    p = paw(S, scale=0.82 if maskable else 1.06, offset=(0, 24 if maskable else 16))
    base.alpha_composite(p)
    base.resize((px, px), Image.LANCZOS).save(path)
    print("wrote", path, px)


make("icons/icon-192.png", 192)
make("icons/icon-512.png", 512)
make("icons/icon-180.png", 180)
make("icons/icon-maskable-512.png", 512, maskable=True)
