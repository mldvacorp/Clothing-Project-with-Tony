#!/usr/bin/env python3
"""Generate the app's fitted outfit pictures on your own GPU, with FASHN's open model (VTON v1.5, Apache-2.0).

Run from the repository root (run.ps1 does this for you):

    python studio-tools/local-tryon/generate_looks.py --weights-dir fashn-vton-1.5/weights

For each mannequin it dresses every upper piece (top or jacket) with every bottom, plus each piece alone and
each long coat or dress alone, and writes looks/<dept>/<ids>.webp. Pictures that already exist are kept
unless --force is given, so adding garments only generates the new combinations.
"""
import argparse, json, os
from PIL import Image
from fashn_vton import TryOnPipeline

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
ROOT = os.path.dirname(TOOLS)
G = os.path.join(TOOLS, "garments")

# id -> picture, try-on category, photo type ("flat-lay" product shot or "model" when worn by a person),
# department (w, m, or u for both) and wardrobe slot (top, outer, bottom).
GARMENTS = {
    "st-tee": dict(file="tee.png", category="tops", photo="flat-lay", dept="u", slot="top"),
    "st-hoodie": dict(file="hoodie.png", category="tops", photo="flat-lay", dept="u", slot="top"),
    "st-biker": dict(file="biker.png", category="tops", photo="flat-lay", dept="w", slot="outer"),
    "st-jeans": dict(file="jeans.png", category="bottoms", photo="flat-lay", dept="u", slot="bottom"),
    "st-trousers": dict(file="trousers.png", category="bottoms", photo="flat-lay", dept="w", slot="bottom"),
    "st-trench": dict(file="trench.png", category="one-pieces", photo="flat-lay", dept="w", slot="outer"),
}
with open(os.path.join(HERE, "trend-garments.json")) as f:
    GARMENTS.update(json.load(f))
# One mannequin per department and body type. The medium ("regular") body keeps the plain folder name.
BODIES = ["slim", "lean", "regular", "full", "plus"]
MANNEQUINS = {}
for _d in ("w", "m"):
    for _b in BODIES:
        MANNEQUINS[_d if _b == "regular" else f"{_d}-{_b}"] = os.path.join("bodies", f"{_d}-{_b}.png")


def on_white(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, "white")
    bg.alpha_composite(im)
    return bg.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights-dir", required=True)
    ap.add_argument("--steps", type=int, default=30, help="20 fast, 30 balanced, 50 best quality")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--only", choices=list(MANNEQUINS), help="generate one mannequin only, e.g. w, m-plus")
    ap.add_argument("--force", action="store_true", help="regenerate pictures that already exist")
    args = ap.parse_args()

    pipe = TryOnPipeline(weights_dir=args.weights_dir)

    def dress(person, gid):
        g = GARMENTS[gid]
        return pipe(person_image=person, garment_image=on_white(os.path.join(G, g["file"])), category=g["category"],
                    garment_photo_type=g["photo"], num_timesteps=args.steps, seed=args.seed).images[0]

    made = 0
    for folder, mannequin in MANNEQUINS.items():
        dept = folder[0]
        if args.only and folder != args.only:
            continue
        out_dir = os.path.join(ROOT, "looks", folder)
        os.makedirs(out_dir, exist_ok=True)
        path = lambda key: os.path.join(out_dir, key + ".webp")
        todo = lambda key: args.force or not os.path.exists(path(key))

        def save(im, key):
            nonlocal made
            im.save(path(key), "WEBP", quality=92)
            made += 1
            print("wrote", folder, key, flush=True)

        mine = [k for k, g in GARMENTS.items() if g["dept"] in (dept, "u")]
        uppers = [k for k in mine if GARMENTS[k]["category"] == "tops"]
        bottoms = [k for k in mine if GARMENTS[k]["category"] == "bottoms"]
        ones = [k for k in mine if GARMENTS[k]["category"] == "one-pieces"]
        person = on_white(os.path.join(TOOLS, "mannequins", mannequin))

        for up in uppers:
            pairs = ["+".join(sorted([up, b])) for b in bottoms]
            if not (todo(up) or any(todo(k) for k in pairs)):
                continue
            worn = dress(person, up)        # needed as the base for its combinations even if its own picture exists
            if todo(up):
                save(worn, up)
            for b, key in zip(bottoms, pairs):
                if todo(key):
                    save(dress(worn, b), key)
        for b in bottoms:
            if todo(b):
                save(dress(person, b), b)
        for one in ones:
            if todo(one):
                save(dress(person, one), one)
    print(f"{made} new pictures")


if __name__ == "__main__":
    main()
