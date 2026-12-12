"""
Text drawn as SVG path data in Baloo 2, for the icon set and the owl
(src/lib/icons/glyphs.ts): text inside an illustration never depends on a
font being loaded.

Usage: python scripts/text-paths.py '[["ABC", 32, 34.5, 18, 800, 0]]'
Each item is [text, x, y, size, weight, rotation in degrees]: x is the middle
of the text (text-anchor middle), y its baseline; the rotation turns the text
around (x, y). Prints one path per item as JSON.

Requirements: pip install fonttools brotli
"""

import json
import math
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONT = Path(__file__).resolve().parent.parent / 'static' / 'fonts' / 'baloo-2-latin.woff2'
_fonts = {}


def font(weight):
    if weight not in _fonts:
        _fonts[weight] = instancer.instantiateVariableFont(TTFont(FONT), {'wght': weight})
    return _fonts[weight]


def num(v):
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return '0' if s == '-0' else s


def text_path(text, x, y, size, weight=800, rotation=0):
    f = font(weight)
    scale = size / f['head'].unitsPerEm
    cmap, glyphs, metrics = f.getBestCmap(), f.getGlyphSet(), f['hmtx']
    names = [cmap[ord(c)] for c in text]
    offset = -sum(metrics[n][0] for n in names) * scale / 2
    cos, sin = math.cos(math.radians(rotation)), math.sin(math.radians(rotation))
    pen = SVGPathPen(glyphs, ntos=num)
    for n in names:
        # Font units (y up) to the page (y down), turned around (x, y).
        t = (cos * scale, sin * scale, sin * scale, -cos * scale, x + cos * offset, y + sin * offset)
        glyphs[n].draw(TransformPen(pen, t))
        offset += metrics[n][0] * scale
    return pen.getCommands()


if __name__ == '__main__':
    print(json.dumps([text_path(*item) for item in json.loads(sys.argv[1])], indent=1))
