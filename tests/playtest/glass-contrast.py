"""Contrast of the Pass / Resign texts town-glass-look.js shot: each text's colour against the pixels behind it (its clip,
shot with the text made invisible). WCAG ratio per pixel; the median and the 10th percentile. AA for this text (14 px
bold, not "large"): 4.5. Below it at the median: FAIL; below it at the 10th percentile only: NOTE (patchy).
Usage: python3 tests/playtest/glass-contrast.py [out/town-glass]"""
import json, os, re, sys
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'out/town-glass')
M = json.load(open(os.path.join(OUT, 'measures.json')))

def lum(r, g, b):
    def c(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)

def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

worst = None
for m in M:
    f = os.path.join(OUT, m['file'])
    if not os.path.exists(f):
        print('FAIL no shot', m['file']); continue
    t = [float(x) for x in re.findall(r'[\d.]+', m['color'])][:3]
    lt = lum(*t)
    im = Image.open(f).convert('RGB')
    rs = sorted(ratio(lt, lum(*px)) for px in im.getdata())
    med, p10, lo = rs[len(rs) // 2], rs[len(rs) // 10], rs[0]
    tag = 'ok  ' if p10 >= 4.5 else ('NOTE' if med >= 4.5 else 'FAIL')
    print(f"{tag} contrast {m['size']:>10} {m['id']:<7} {m['text']:<7} median {med:5.2f}  p10 {p10:5.2f}  min {lo:5.2f}  ({m['color']}, {m['font']}{', a challenger behind' if m.get('behindFoe') else ''})")
    if worst is None or p10 < worst[0]:
        worst = (p10, m)
if worst:
    print(f"NOTE the lowest 10th percentile: {worst[0]:.2f} ({worst[1]['size']}, {worst[1]['id']}, {worst[1]['text']})")
