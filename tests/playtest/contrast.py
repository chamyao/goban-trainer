"""Contrast of the texts misaeng-theme-look.js measured: each text's colour against the pixels behind it (its clip, shot
with the text made invisible). WCAG contrast ratio per pixel; the line gives the median and the 10th percentile (the
darkest/lightest patches the text crosses). Below 4.5 (3 for large text: 18.5 px bold or 24 px) at the median is flagged
"low"; below that at the 10th percentile only, "patchy". The rows are grouped by stop and text, the themes side by side,
so a theme's change from Classic shows.
Usage: python3 tests/playtest/contrast.py [out/misaeng-theme]"""
import json, os, re, sys
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'out/misaeng-theme')
M = json.load(open(os.path.join(OUT, 'measures.json')))

def lum(r, g, b):
    def c(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)

def ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)

def rgba(s):
    v = [float(x) for x in re.findall(r'[\d.]+', s)]
    return v[:3], (v[3] if len(v) > 3 else 1.0)

rows = []
for m in M:
    f = os.path.join(OUT, m['file'])
    if not os.path.exists(f):
        continue
    (r, g, b), a = rgba(m['color'])
    im = Image.open(f).convert('RGB')
    im.thumbnail((200, 200))
    px = list(im.getdata())
    rs = []
    for (pr, pg, pb) in px:
        # a translucent text colour lands on the pixel behind it
        tr, tg, tb = (r * a + pr * (1 - a), g * a + pg * (1 - a), b * a + pb * (1 - a))
        rs.append(ratio(lum(tr, tg, tb), lum(pr, pg, pb)))
    rs.sort()
    med, p10 = rs[len(rs) // 2], rs[len(rs) // 10]
    large = m['size'] >= 24 or (m['size'] >= 18.5 and m['bold'])
    need = 3.0 if large else 4.5
    flag = 'low' if med < need else 'patchy' if p10 < need else ''
    rows.append((m, med, p10, need, flag))

key = lambda x: (x[0]['dev'], x[0]['book'], x[0]['where'], x[0]['sel'])
seen = {}
for m, med, p10, need, flag in rows:
    seen.setdefault(key((m,)), {})[m['theme']] = (med, p10, need, flag, m)
themes = [t for t in ('classic', 'seasonal', 'tavern') if any(m['theme'] == t for m in M)]
print(f"{'device / book / stop / text':58} " + ' '.join(f'{t:>18}' for t in themes))
bad = 0
for k in sorted(seen):
    d = seen[k]
    cells = []
    for t in themes:
        if t in d:
            med, p10, need, flag, m = d[t]
            cells.append(f"{med:5.1f} ({p10:4.1f}){' ' + flag if flag else '':7}")
            if flag and t != 'classic':
                base = d.get('classic')
                if not base or base[0] >= base[2] or flag == 'low':
                    bad += 1
        else:
            cells.append(f"{'—':>18}")
    m = next(iter(d.values()))[4]
    print(f"{k[0][:8]:8} B{1 if k[1] == 21 else 2} {k[2]:8} {k[3][:36]:36} " + ' '.join(f'{c:>18}' for c in cells) + f"   \"{m['text'][:30]}\"")
print(f"\nmedian contrast (10th percentile); need 4.5, or 3 for large text. Flagged in a theme where Classic was fine, or low: {bad}")
