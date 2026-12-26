"""DotGothic16 を JIS X 0208 の範囲に絞って woff2 にする。
使い方: python3 tools/subset-font.py DotGothic16_400Regular.ttf assets/DotGothic16.woff2
"""
import sys
from fontTools import subset
chars = set(range(0x20, 0x7F)) | {0x2013, 0x2014, 0x2015, 0x2025, 0x2026, 0x25B2, 0x25BC, 0xD7}
for r in range(0x21, 0x7F):
    for c in range(0x21, 0x7F):
        try:
            chars |= {ord(x) for x in bytes([0x1B, 0x24, 0x42, r, c, 0x1B, 0x28, 0x42]).decode("iso2022_jp")}
        except (UnicodeDecodeError, TypeError):
            pass
opt = subset.Options(flavor="woff2", layout_features=["kern"], hinting=False, desubroutinize=True)
font = subset.load_font(sys.argv[1], opt)
s = subset.Subsetter(opt)
s.populate(unicodes=chars)
s.subset(font)
subset.save_font(font, sys.argv[2], opt)
