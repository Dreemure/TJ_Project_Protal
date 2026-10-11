"""生成 SEO 静态资源：public/og-default.jpg 与 public/logo.png。

这两个文件被 src/config/seo.ts 的 DEFAULT_OG_IMAGE / SITE_LOGO 引用，
缺少会让 og:image 与 Organization.logo 在线上 404。

用法：
    python scripts/gen-seo-assets.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"

# 品牌色：取自 index.html 的 theme-color
BRAND = (0, 102, 179)
BRAND_DARK = (0, 66, 120)
WHITE = (255, 255, 255)
ACCENT = (255, 196, 61)

FONT_BOLD = "C:/Windows/Fonts/msyhbd.ttc"
FONT_REGULAR = "C:/Windows/Fonts/msyh.ttc"


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def centered(draw: ImageDraw.ImageDraw, text: str, font, y: int, width: int, fill) -> None:
    """在给定宽度内水平居中绘制一行文字"""
    left, top, right, bottom = draw.textbbox((0, 0), text, font=font)
    draw.text(((width - (right - left)) / 2 - left, y - top), text, font=font, fill=fill)


def make_og_image() -> Path:
    """1200x630 的默认分享图（Open Graph 推荐尺寸）"""
    width, height = 1200, 630
    img = Image.new("RGB", (width, height), BRAND)
    draw = ImageDraw.Draw(img)

    # 右下角加深，做出简单的渐变层次
    for i in range(height // 2):
        ratio = i / (height // 2)
        color = tuple(
            int(BRAND[c] + (BRAND_DARK[c] - BRAND[c]) * ratio) for c in range(3)
        )
        draw.line([(0, height // 2 + i), (width, height // 2 + i)], fill=color)

    # 顶部品牌装饰条
    draw.rectangle([0, 0, width, 14], fill=ACCENT)

    centered(draw, "天机学堂", load_font(FONT_BOLD, 130), 150, width, WHITE)
    centered(
        draw,
        "在线 IT 职业教育平台",
        load_font(FONT_REGULAR, 52),
        330,
        width,
        ACCENT,
    )
    centered(
        draw,
        "Java · 前端 · Python · 大数据 · 人工智能",
        load_font(FONT_REGULAR, 40),
        430,
        width,
        WHITE,
    )
    centered(
        draw,
        "黑马程序员旗下品牌",
        load_font(FONT_REGULAR, 32),
        520,
        width,
        (200, 220, 240),
    )

    out = PUBLIC / "og-default.jpg"
    img.save(out, "JPEG", quality=90, optimize=True)
    return out


def make_logo() -> Path:
    """512x512 的方形 Logo，供结构化数据 Organization.logo 使用"""
    size = 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # 圆角方块底
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=96, fill=BRAND)
    draw.rectangle([0, 0, size, 22], fill=ACCENT)
    draw.rounded_rectangle([0, 0, size - 1, 22], radius=11, fill=ACCENT)

    centered(draw, "天机", load_font(FONT_BOLD, 168), 130, size, WHITE)
    centered(draw, "学堂", load_font(FONT_BOLD, 168), 268, size, ACCENT)

    out = PUBLIC / "logo.png"
    img.save(out, "PNG", optimize=True)
    return out


if __name__ == "__main__":
    PUBLIC.mkdir(exist_ok=True)
    for path in (make_og_image(), make_logo()):
        print(f"generated {path.relative_to(ROOT)} ({path.stat().st_size} bytes)")
