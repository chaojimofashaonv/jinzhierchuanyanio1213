"""yanio 应用图标生成器
图标里直接排英文 yanio：桌面默认的纸白底 + 墨色衬线字。
字形从 Georgia Bold 抽出来转成 path（不依赖字体），再导出 SVG 与 PNG。
用法：python -I build.py        输出到 ../ 与 ../png
"""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.dirname(HERE)          # assets/icons
PNG = os.path.join(DEST, "png")

FONT = TTFont(r"C:\Windows\Fonts\georgiab.ttf")   # Georgia Bold

INK = "#26241f"      # 桌面 --ink
PAPER = "#fbfaf6"    # 桌面 --paper
WORD = "yanio"
_CACHE = {}


def _glyph(font, ch):
    key = (id(font), ch)
    if key not in _CACHE:
        gs = font.getGlyphSet()
        gname = font.getBestCmap()[ord(ch)]
        bp = BoundsPen(gs)
        gs[gname].draw(bp)
        _CACHE[key] = dict(gs=gs, gname=gname, bounds=bp.bounds,
                           adv=gs[gname].width, upem=font["head"].unitsPerEm)
    return _CACHE[key]


def place(font, ch, size, x=0.0, y=0.0):
    """在 (x, 基线 y) 落笔；返回 (path_d, 墨迹 bbox, 前进宽度)，px，y 向下。"""
    d = _glyph(font, ch)
    s = size / d["upem"]
    pen = SVGPathPen(d["gs"], ntos=lambda v: f"{v:.2f}")
    d["gs"][d["gname"]].draw(TransformPen(pen, (s, 0, 0, -s, x, y)))
    x0, y0, x1, y1 = d["bounds"]
    return pen.getCommands(), (x + x0 * s, y - y1 * s, x + x1 * s, y - y0 * s), d["adv"] * s


def word(font, text, size, tracking=0.0, x=0.0, baseline=0.0):
    ds, boxes, cur = [], [], x
    for ch in text:
        dd, bb, adv = place(font, ch, size, cur, baseline)
        ds.append(dd)
        boxes.append(bb)
        cur += adv + tracking
    ink = (min(b[0] for b in boxes), min(b[1] for b in boxes),
           max(b[2] for b in boxes), max(b[3] for b in boxes))
    return " ".join(ds), ink, cur - tracking - x


# ------------------------------------------------------------------ 字标
def word_path(width_ratio=0.74, tracking_em=0.03, dy=-0.012):
    """把 yanio 排进 1024 画布：宽度占 width_ratio，墨迹居中，再往下 dy 做视觉居中。"""
    fs0, tr0 = 1000, 1000 * tracking_em
    _, bb0, _ = word(FONT, WORD, fs0, tr0)
    s = (width_ratio * 1024) / (bb0[2] - bb0[0])
    fs, tr = fs0 * s, tr0 * s
    _, bb1, _ = word(FONT, WORD, fs, tr)
    x = 512 - (bb1[0] + bb1[2]) / 2
    y = 512 - (bb1[1] + bb1[3]) / 2 + dy * 1024
    return word(FONT, WORD, fs, tr, x, y)[0]


# ------------------------------------------------------------------ 图标
def icon_body(rid="a", radius=232, edge=True, width_ratio=0.72):
    d = word_path(width_ratio)
    edges = ""
    if edge:
        edges = (f'\n  <rect x="1.6" y="1.6" width="1020.8" height="1020.8" rx="{max(radius - 1.6, 0)}" '
                 f'fill="none" stroke="rgba(38,36,31,.085)" stroke-width="3.2"/>'
                 f'\n  <rect x="1.6" y="1.6" width="1020.8" height="1020.8" rx="{max(radius - 1.6, 0)}" '
                 f'fill="none" stroke="url(#rim-{rid})" stroke-width="3.2"/>')
    return f'''<defs>
    <linearGradient id="paper-{rid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".46" stop-color="#fdfcf8"/>
      <stop offset="1" stop-color="#f5f2ea"/>
    </linearGradient>
    <linearGradient id="rim-{rid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity=".85"/>
      <stop offset=".4" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="{radius}" fill="url(#paper-{rid})"/>{edges}
  <path d="{d}" fill="{INK}"/>'''


def icon_svg(size=1024, width_ratio=0.72, rid="a"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
            f'viewBox="0 0 1024 1024" role="img" aria-label="yanio">\n  '
            + icon_body(rid, width_ratio=width_ratio) + "\n</svg>\n")


def favicon_svg(size=64):
    """标签页图标：字排到 88%，16/32px 下比正式图标更认得出来。"""
    return icon_svg(size, width_ratio=0.88, rid="v")


def icon_flat_svg(size=1024):
    body = icon_body("f").replace('fill="url(#paper-f)"', 'fill="#ffffff"')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
            f'viewBox="0 0 1024 1024" role="img" aria-label="yanio">\n  '
            + body + "\n</svg>\n")


def icon_square_svg(size=1024):
    """满版方图（纸面铺满、无圆角）——给 iOS / 安卓启动图标用，系统自己蒙版。"""
    body = icon_body("s", radius=0, edge=False)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" '
            f'viewBox="0 0 1024 1024" role="img" aria-label="yanio">\n  '
            + body + "\n</svg>\n")


if __name__ == "__main__":
    os.makedirs(DEST, exist_ok=True)
    os.makedirs(PNG, exist_ok=True)
    files = {
        "yanio-icon.svg": icon_svg(),
        "yanio-icon-flat.svg": icon_flat_svg(),
        "yanio-icon-square.svg": icon_square_svg(),
        "yanio-favicon.svg": favicon_svg(),
    }
    for name, svg in files.items():
        with open(os.path.join(DEST, name), "w", encoding="utf-8") as f:
            f.write(svg)
    for name in files:
        print(name, os.path.getsize(os.path.join(DEST, name)))
