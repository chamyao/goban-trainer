"""Pair Town's art (town.js; docs/pair-town-plan.md, "Art"): painted by Seedream 5 Pro in the avatar portraits' soft
anime painting style, in a modern everyday city. Original: nothing from Bakugan or any other game.

    python3 tools/gen_town.py [SCENE ...]     # -> assets/town/<scene>.webp (1920x1080) + raw/<scene>.png, ~$0.09 each (2K)

REPLICATE_API_TOKEN comes from the environment. One try each; fix a scene by an image edit, never by repainting.
"""
import io
import os
import sys
import time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
OUT = ROOT / "assets/town"

LOOK = ("Soft painterly anime illustration, the style of a polished visual-novel background: clean shapes, gentle "
        "cel-like shading, warm natural light, rich but soft colours, a modern everyday Asian city. Original "
        "design, no logos, no brand names, no text or lettering on signs, no characters from any game or show.")
SCENES = {
    "park": "A wide view of a small city park in late afternoon golden light, seen at eye level as a game background: "
            "on the left a round stone go table with a go board on it and two stone stools under a big leafy shade "
            "tree; wooden park benches; a round stone fountain toward the back; a drinks vending machine with glowing "
            "panels; at the right edge the front of a small corner convenience shop with an awning and a glass "
            "door; low apartment buildings and a few balconies behind the trees; a paved plaza with open empty "
            "ground in the middle-left and middle-right of the picture, kept clear. No people at all, empty scene. "
            + LOOK,
}


def paint(name):
    from gen_stills import fetch, http
    h = {"Authorization": f"Bearer {os.environ['REPLICATE_API_TOKEN']}", "Prefer": "wait"}
    r = http("https://api.replicate.com/v1/models/bytedance/seedream-5-pro/predictions",
             {"input": {"prompt": SCENES[name], "aspect_ratio": "16:9", "size": "2K", "output_format": "png"}}, h)
    while r.get("status") not in ("succeeded", "failed", "canceled"):
        time.sleep(2); r = http(r["urls"]["get"], headers=h)
    if r["status"] != "succeeded":
        sys.exit(f"{name}: {r['status']} {r.get('error')}")
    out = r["output"]
    raw = Image.open(io.BytesIO(fetch(out[0] if isinstance(out, list) else out))).convert("RGB")
    (OUT / "raw").mkdir(parents=True, exist_ok=True); raw.save(OUT / "raw" / f"{name}.png")
    im = raw.resize((1920, 1080), Image.LANCZOS)
    for q in (82, 75, 68, 60):
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() < 400_000:
            break
    (OUT / f"{name}.webp").write_bytes(buf.getvalue())
    print(f"  {name}: {raw.size} -> 1920x1080, {buf.tell() // 1024} KB (q{q})")


if __name__ == "__main__":
    for n in sys.argv[1:] or SCENES:
        paint(n)
