"""Pair Town's art (town.js; docs/pair-town-plan.md, "Art"): painted by Seedream 5 Pro in the avatar portraits' soft
anime painting style, in a modern everyday city. Original: nothing from Bakugan or any other game.

    python3 tools/gen_town.py [SCENE ...]     # -> assets/town/<scene>.webp (1920x1080) + raw/<scene>.webp, ~$0.09 each (2K)
    python3 tools/gen_town.py people [ID ...] # waist-up portraits, painted from each description alone (no reference
                                              # image) -> assets/town/people/<id>.webp, cut out, ~$0.05 each
    python3 tools/gen_town.py fix ID "instruction"  # an edit of a portrait (raw/<id>.webp; the old one kept as
                                              # raw/<id>.orig.webp), painted from the instruction alone
    python3 tools/gen_town.py scene [KEY ...]  # a place repainted with its people in it (their portraits as face
                                              # references) -> assets/town/scene/<key>.webp, ~$0.09 each (2K)
    python3 tools/gen_town.py stamps [ID ...] # the stamp card's ink stamps and the padlock -> assets/town/stamps/
    python3 tools/gen_town.py figures [ID ...] # full-body standing figures, edits of each portrait (same person)
                                              # -> assets/town/figures/<id>.webp, cut out, 400 px tall, ~$0.05 each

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
    # behind the board in a match (town.js): a calm, softer, slightly darker middle where the board sits
    "match/kids": "A corner of a small city park's playground on a bright sunny afternoon: a sandbox with a few toy "
                  "buckets on the left, a colourful slide and a little climbing frame on the right, trees and a low "
                  "fence behind. The middle of the picture is calm open ground in soft gentle light, with no strong "
                  "detail in the centre. No people at all, empty scene. " + "{LOOK}",
    "match/rivals": "A small concrete skatepark at dusk: smooth curved ramps and a quarter pipe on the left and right, "
                    "clean bare concrete walls with no graffiti, warm string lights strung overhead, a purple-orange "
                    "evening sky. The middle of the picture is calm smooth concrete in softer, slightly darker light, "
                    "with no strong detail in the centre. No people at all, empty scene. " + "{LOOK}",
    "match/office": "An office-district plaza at lunchtime: a small cafe table with two chairs and a coffee cup at the "
                    "left, potted trees and a bench at the right, tall glass office towers reflecting a blue sky "
                    "behind. The middle of the picture is calm open paving in soft light, with no strong detail in "
                    "the centre. No people at all, empty scene. " + "{LOOK}",
    "match/club": "Inside a modern neighbourhood go club: rows of low wooden tables each with a go board, stone bowls "
                  "and a small game clock, warm pendant lamps, a polished wooden floor, shelves of go books and a "
                  "large window at the back. The middle of the picture is calm and softly lit, a little darker, with "
                  "no strong detail in the centre. No people at all, empty room. " + "{LOOK}",
    "match/cup": "Inside a small neighbourhood community hall set up for a go tournament final: a single wooden go "
                 "table with a board and two stone bowls on a low stage under warm spotlights, colourful pennant "
                 "bunting strung across the ceiling, a small gold trophy on a side table, rows of empty folding chairs "
                 "facing the stage. The middle of the picture is calm and softly lit, with no strong detail in the "
                 "centre. No people at all, no readable text or banners with writing. " + "{LOOK}",
    "map": "A painted illustrated map of a small modern neighbourhood seen from slightly above at an angle, like a "
           "cosy game world map: a winding river runs through it with two small bridges, and roads link six places: "
           "a riverside park with trees and a little playground at the left middle; a small concrete skate park near "
           "the top middle-right; an office plaza with a fountain and a few glass towers at the right lower middle; a "
           "two-storey go club above a bakery with a hanging lantern at the right upper middle; a small corner shop "
           "at the top left; a small community hall with a notice board outside at the bottom middle. Houses, trees "
           "and little gardens fill the gaps, with an open patch of ground or plaza in front of each of the six places. "
           "No people, no cars, no readable text or labels anywhere. " + "{LOOK}",
    "shop": "Inside a cosy little corner convenience shop in the late afternoon: a glowing drinks fridge on the left, "
            "shelves of colourful snacks, a small wooden shelf of go books and a go board on display, a counter with "
            "a till at the right, warm light through the front window. No people at all. " + "{LOOK}",
    "hall": "Inside a small neighbourhood community hall: a big cork notice board covered in pinned paper notes and "
            "flyers with no readable writing on the back wall, a few low wooden go tables with boards and stone bowls, "
            "folding chairs, warm ceiling lights, a polished wooden floor, windows with afternoon light. No people at "
            "all. " + "{LOOK}",
    "park": "A wide view of a small city park in late afternoon golden light, seen at eye level as a game background: "
            "on the left a round stone go table with a go board on it and two stone stools under a big leafy shade "
            "tree; wooden park benches; a round stone fountain toward the back; a drinks vending machine with glowing "
            "panels; at the right edge the front of a small corner convenience shop with an awning and a glass "
            "door; low apartment buildings and a few balconies behind the trees; a paved plaza with open empty "
            "ground in the middle-left and middle-right of the picture, kept clear. No people at all, empty scene. "
            + LOOK,
}


for k in SCENES:
    SCENES[k] = SCENES[k].replace("{LOOK}", LOOK)

PLOOK = ("Waist-up portrait, facing slightly to one side, looking at the viewer. Polished modern anime illustration "
         "for a visual novel: clean confident line work, soft cel shading with gentle gradients, warm natural light, "
         "expressive anime eyes, an original character with their own distinct face shape, features and proportions. "
         "Plain flat pure white background, nothing else. No text, no logos.")
# Painted from words alone: a reference portrait lends its face (Ms. Ito got Young-yi's, Mina got Hana's; the user:
# "lets get some diversity"), so each person's description carries their own distinct look instead
PEOPLE = {   # id: who (Pair Town's partners and challengers, docs/pair-town-plan.md)
    "hana": "Hana, a calm, steady high-school girl of about sixteen: neat straight black hair in a tidy low ponytail, "
            "a navy school blazer with a small red ribbon, a white collar, a gentle composed smile.",
    "kai": "Kai, an energetic high-school boy of about sixteen: messy light-brown hair, a bright orange hoodie, a big "
           "confident grin, holding a skateboard under one arm.",
    "yuna": "Yuna, a dreamy art student of about nineteen: soft wavy auburn hair, a cream oversized cardigan over a "
            "striped top, holding a sketchbook and a pencil, a thoughtful warm look.",
    "minho": "Minho, an eager Korean boy of about nine: a neat bowl haircut, a blue-and-white striped t-shirt, a small "
             "backpack strap on one shoulder, a determined little frown.",
    "jiwoo": "Jiwoo, a cheeky Korean girl of about seven, Minho's little sister: black hair in two short pigtails with "
             "yellow hair ties, a pink t-shirt with a star, a mischievous grin.",
    "dex": "Dex, a cool laid-back skater boy of about seventeen: a black cap worn backwards, dark hair, a loose white "
           "t-shirt under an open olive overshirt, a relaxed smirk.",
    "rio": "Rio, a bold skater girl of about sixteen: short dark hair with bleached tips, a red flannel shirt over a "
           "black tee, a plaster on one cheek, a challenging grin.",
    "park": "Mr. Park, a Korean office worker of about thirty-five on his lunch break: short neat hair, rectangular "
            "glasses, a white shirt with the sleeves rolled up, a loosened navy tie and an ID lanyard, holding a "
            "paper coffee cup, a tired but friendly smile.",
    "ito": "Ms. Ito, a sharp Japanese office worker of about thirty on her lunch break: a sleek chin-length bob, a "
           "light grey blazer over a white blouse, small pearl earrings, a confident knowing smile.",
    "oh": "Mr. Oh, a kind Korean retiree of about seventy: neat grey hair, round glasses, a brown knitted cardigan over "
          "a checked shirt, a wise patient smile.",
    "han": "Mrs. Han, a lively Korean retiree of about sixty-eight: short permed grey hair, a plum floral blouse with a "
           "lilac cardigan, a gold brooch, a sharp amused smile.",
    "daeho": "Dae-ho, a cocky rival of about eighteen: a tall lanky build, warm tan skin, a sharp angular jaw, hooded "
             "eyes, ash-grey dyed hair in a messy textured undercut, a crooked cocky grin, a navy bomber jacket over a "
             "plain white tee, a thin silver chain, one white earbud in one ear, hands in his jacket pockets.",
    "mina": "Mina, a cool, unsmiling rival of about seventeen: a long oval face, pale cool-toned skin, heavy straight "
            "dark brows, sharp upturned cat-like eyes with a small beauty mark under one eye, a sleek glossy black bob "
            "cut asymmetrically longer on one side with no bangs, a cool unimpressed expression, a long grey cardigan "
            "over a black turtleneck, small silver hoop earrings, arms crossed.",
}
FIGURES = ["minho", "jiwoo", "dex", "rio", "park", "ito", "oh", "han", "daeho", "mina"]


def _seedream(prompt, aspect, images=(), size="1K"):
    import base64
    from gen_stills import fetch, http
    h = {"Authorization": f"Bearer {os.environ['REPLICATE_API_TOKEN']}", "Prefer": "wait"}
    inp = {"prompt": prompt, "aspect_ratio": aspect, "size": size, "output_format": "png"}
    if images:
        uris = []
        for im in images:
            buf = io.BytesIO(); im.convert("RGB").save(buf, "JPEG", quality=92)
            uris.append("data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode())
        inp["image_input"] = uris
    r = http("https://api.replicate.com/v1/models/bytedance/seedream-5-pro/predictions", {"input": inp}, h)
    while r.get("status") not in ("succeeded", "failed", "canceled"):
        time.sleep(2); r = http(r["urls"]["get"], headers=h)
    if r["status"] != "succeeded":
        raise RuntimeError(f"{r['status']} {r.get('error')}")
    out = r["output"]
    return Image.open(io.BytesIO(fetch(out[0] if isinstance(out, list) else out))).convert("RGB")


def _on_white(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
    return bg


def _cut(raw):
    from build_portraits import cut_851
    cut = cut_851(raw)
    return cut.crop(cut.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox())


def people(ids):
    (OUT / "people/raw").mkdir(parents=True, exist_ok=True)
    for i in ids or PEOPLE:
        raw = _seedream(f"{PEOPLE[i]} {PLOOK}", "3:4")
        raw.save(OUT / "people/raw" / f"{i}.webp", quality=95)
        cut = _cut(raw)
        if cut.height > 720:
            cut = cut.resize((round(cut.width * 720 / cut.height), 720), Image.LANCZOS)
        cut.save(OUT / "people" / f"{i}.webp", quality=90)
        print(f"  people/{i}: {cut.size}")


def fix(i, instruction):
    rawp = OUT / "people/raw" / f"{i}.webp"
    orig = rawp.with_name(f"{i}.orig.webp")
    if not orig.exists():
        orig.write_bytes(rawp.read_bytes())
    raw = _seedream("Edit this image. " + instruction + " Keep it a polished modern anime illustration: clean line "
                    "work, soft cel shading, expressive anime eyes, not realistic. Keep the waist-up framing, pose and "
                    "outfit. Plain flat pure white background, nothing else.", "3:4", [Image.open(rawp)])
    raw.save(rawp, quality=95)
    cut = _cut(raw)
    if cut.height > 720:
        cut = cut.resize((round(cut.width * 720 / cut.height), 720), Image.LANCZOS)
    cut.save(OUT / "people" / f"{i}.webp", quality=90)
    print(f"  people/{i}: fixed {cut.size}")


# the places with their people painted in (town.js taps them by assets/town/scene/hotspots.json): key: (the place's
# painting, the people in it in order, what to paint)
PEOPLED = {
    "park-kids": ("raw/park", ["minho", "jiwoo"],
                  "Minho and his little sister Jiwoo crouch and lean over the round stone go table under the big tree on "
                  "the left, mid-game, Minho frowning in thought with a stone in his fingers, Jiwoo grinning."),
    "skate-crew": ("raw/match/rivals", ["dex", "rio"],
                   "Dex and Rio sit on the edge of the curved ramp at the left, a go board on an upturned wooden crate "
                   "between them, mid-game, relaxed, their skateboards resting beside them."),
    "skate-both": ("raw/match/rivals", ["dex", "rio", "daeho", "mina"],
                   "Dex and Rio sit on the edge of the curved ramp at the left, a go board on an upturned wooden crate "
                   "between them, mid-game. Further right, Dae-ho and Mina lean on the metal grind rail, watching: "
                   "Dae-ho grinning with hands in his pockets, Mina with her arms crossed."),
    "plaza-office": ("raw/match/office", ["park", "ito"],
                     "Mr. Park and Ms. Ito sit at the small cafe table at the left, a go board between their coffee "
                     "cups, mid-game on their lunch break, Mr. Park thinking, Ms. Ito confident."),
    "club-seniors": ("raw/match/club", ["oh", "han"],
                     "Mr. Oh and Mrs. Han sit facing each other at the nearest go table in the lower right, mid-game, "
                     "Mrs. Han placing a stone with a sharp smile, Mr. Oh calm and patient."),
    "club-both": ("raw/match/club", ["oh", "han", "daeho", "mina"],
                  "Mr. Oh and Mrs. Han sit facing each other at the nearest go table in the lower right, mid-game. In "
                  "the back by the window, Dae-ho and Mina stand watching, Dae-ho grinning, Mina arms crossed."),
    "hall-hana": ("raw/hall", ["hana"], "Hana sits at the go table by the window on the right, turned toward the "
                  "viewer with a calm warm smile, a hand resting by the board."),
    "hall-kai": ("raw/hall", ["kai"], "Kai sits at the go table by the window on the right, turned toward the viewer "
                 "with a big grin, leaning forward on one elbow, his skateboard propped against the table."),
    "hall-yuna": ("raw/hall", ["yuna"], "Yuna sits at the go table by the window on the right, turned toward the viewer "
                  "with a gentle thoughtful smile, her sketchbook open beside the board."),
    "cup-final": ("raw/match/cup", ["daeho", "mina"],
                  "The rows of folding chairs are now filled with an audience of townspeople seen from behind, the "
                  "backs of their heads, soft and simple. On the stage at the go table, Dae-ho and Mina sit on the "
                  "far side facing the viewer, waiting for their opponents, and the two chairs on the near side of "
                  "the table are empty."),
}


def scene(keys):
    (OUT / "scene").mkdir(parents=True, exist_ok=True); (OUT / "raw/scene").mkdir(parents=True, exist_ok=True)
    for k in keys or PEOPLED:
        base, who, what = PEOPLED[k]
        bp = OUT / f"{base}.webp"
        bp = bp if bp.exists() else OUT / f"{base}.png"
        imgs = [Image.open(bp).convert("RGB")] + [_on_white(OUT / "people" / f"{i}.webp") for i in who]
        refs = " ".join(f"Image {n + 2} shows {PEOPLE[i].split(':')[0]}." for n, i in enumerate(who))
        raw = _seedream("Edit the first image: keep the place exactly as it is, the same layout, camera, composition, "
                        f"colours and light. Paint people into it: {what} {refs} Each person looks exactly like their "
                        "reference portrait, the same face, hair and outfit, but painted fully into the scene in its "
                        "own soft painterly background style and its lighting, at a natural size with natural shadows, "
                        "no outlines, no cut-out look, no white edges. No other people than those described. No "
                        "readable text.", "16:9", imgs, size="2K")
        raw.save(OUT / "raw/scene" / f"{k}.webp", quality=95)
        im = raw.resize((1920, 1080), Image.LANCZOS)
        for q in (82, 75, 68, 60):
            buf = io.BytesIO(); im.save(buf, "WEBP", quality=q, method=6)
            if buf.tell() < 450_000:
                break
        (OUT / "scene" / f"{k}.webp").write_bytes(buf.getvalue())
        print(f"  scene/{k}: {buf.tell() // 1024} KB")


STAMP = ("A single hand-pressed rubber stamp impression in red vermilion ink on plain white paper, seen flat from above: "
         "{shape} border with a simple bold emblem in the middle, {emblem}; the ink slightly uneven and patchy at the "
         "edges like a real stamp, no text, no letters, no numbers. Plain flat pure white background, nothing else.")
STAMPS = {   # the stamp card (town.js): one per place
    "park": STAMP.format(shape="a round", emblem="a leafy tree"),
    "skate": STAMP.format(shape="a rounded-square", emblem="a skateboard seen from the side"),
    "plaza": STAMP.format(shape="a round", emblem="a fountain with a spray of water"),
    "club": STAMP.format(shape="a rounded-square", emblem="a hanging paper lantern"),
    "lock": ("A small painted iron padlock hanging from a short loop of chain, front-on, dark weathered metal with warm "
             "highlights, in a soft painterly anime illustration style. Plain flat pure white background, nothing else."),
}


def stamps(ids):
    (OUT / "stamps/raw").mkdir(parents=True, exist_ok=True)
    for i in ids or STAMPS:
        raw = _seedream(STAMPS[i], "1:1")
        raw.save(OUT / "stamps/raw" / f"{i}.webp", quality=95)
        if i == "lock":
            cut = _cut(raw); size = 128
        else:   # ink on paper: the ink's darkness is its alpha, its colour one even vermilion
            g = raw.convert("L"); a = g.point(lambda v: max(0, min(255, round((235 - v) * 255 / 150))))
            cut = Image.new("RGBA", raw.size, (200, 48, 32, 0)); cut.putalpha(a)
            cut = cut.crop(a.point(lambda v: 255 if v > 40 else 0).getbbox()); size = 256
        k = size / max(cut.size)
        cut = cut.resize((round(cut.width * k), round(cut.height * k)), Image.LANCZOS)
        out = Image.new("RGBA", (size, size)); out.alpha_composite(cut, ((size - cut.width) // 2, (size - cut.height) // 2))
        for q in (88, 80, 70, 60):
            buf = io.BytesIO(); out.save(buf, "WEBP", quality=q)
            if buf.tell() < 40_000:
                break
        (OUT / "stamps" / f"{i}.webp").write_bytes(buf.getvalue())
        print(f"  stamps/{i}: {size}, {buf.tell() // 1024} KB")


def figures(ids):
    (OUT / "figures/raw").mkdir(parents=True, exist_ok=True)
    for i in ids or FIGURES:
        src = Image.open(OUT / "people/raw" / f"{i}.webp")
        raw = _seedream("Edit this image. Show this exact same person as a full-body standing figure, head to feet, "
                        "standing naturally and relaxed, facing slightly to one side, the same face, hair and outfit, "
                        "with shoes and legs that suit the outfit, small in the frame with space around. The same anime "
                        "painting style. Plain flat pure white background, nothing else, no shadow on the ground.",
                        "9:16", [src])
        raw.save(OUT / "figures/raw" / f"{i}.webp", quality=95)
        cut = _cut(raw)
        cut = cut.resize((round(cut.width * 400 / cut.height), 400), Image.LANCZOS)
        cut.save(OUT / "figures" / f"{i}.webp", quality=90)
        print(f"  figures/{i}: {cut.size}")


def paint(name):
    raw = _seedream(SCENES[name], "16:9", size="2K")
    dest = OUT / f"{name}.webp"; rawp = OUT / "raw" / f"{name}.webp"
    dest.parent.mkdir(parents=True, exist_ok=True); rawp.parent.mkdir(parents=True, exist_ok=True)
    raw.save(rawp, quality=95)
    W, H = (1920, 1200) if name == "map" else (1920, 1080)   # the map is 16:10: the 16:9 painting's sides trimmed
    if W / H != raw.width / raw.height:
        cw = round(raw.height * W / H); x0 = (raw.width - cw) // 2
        raw = raw.crop((x0, 0, x0 + cw, raw.height))
    im = raw.resize((W, H), Image.LANCZOS)
    for q in (82, 75, 68, 60):
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() < (450_000 if name == "map" else 400_000):
            break
    dest.write_bytes(buf.getvalue())
    print(f"  {name}: {raw.size} -> {W}x{H}, {buf.tell() // 1024} KB (q{q})")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["people"]:
        people(a[1:])
    elif a[:1] == ["stamps"]:
        stamps(a[1:])
    elif a[:1] == ["scene"]:
        scene(a[1:])
    elif a[:1] == ["fix"]:
        fix(a[1], a[2])
    elif a[:1] == ["figures"]:
        figures(a[1:])
    else:
        for n in a or SCENES:
            paint(n)
