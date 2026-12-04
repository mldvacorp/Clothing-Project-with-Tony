#!/usr/bin/env python3
"""Generate the app's fitted outfit pictures on your own GPU, with FASHN's open model (VTON v1.5, Apache-2.0).

Run from the repository root, inside the virtual environment made by setup (see README.md here):

    python studio-tools/local-tryon/generate_looks.py --weights-dir fashn-vton-1.5/weights

It dresses each mannequin in every top/jacket + bottom combination and writes looks/<dept>/<ids>.webp,
the same files the app reads through data/fitted-looks.js. NOT YET RUN: written from the model's README.
"""
import argparse, os
from itertools import product
from PIL import Image
from fashn_vton import TryOnPipeline

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
ROOT = os.path.dirname(TOOLS)
G = os.path.join(TOOLS, "garments")

# product id -> (garment picture, try-on category). A long coat is a one-piece and is shown on its own.
TOPS = {"st-tee": "tee.png", "st-hoodie": "hoodie.png", "st-biker": "biker.png"}
BOTTOMS = {"st-jeans": "jeans.png", "st-trousers": "trousers.png"}
ONE_PIECES = {"st-trench": "trench.png"}
# which pieces each department sells (the biker jacket, wide trousers and trench are womenswear)
DEPTS = {
    "w": {"mannequin": "female.png", "tops": list(TOPS), "bottoms": list(BOTTOMS), "one": list(ONE_PIECES)},
    "m": {"mannequin": "male.png", "tops": ["st-tee", "st-hoodie"], "bottoms": ["st-jeans"], "one": []},
}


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
    ap.add_argument("--only", choices=list(DEPTS), help="generate one department only")
    args = ap.parse_args()

    pipe = TryOnPipeline(weights_dir=args.weights_dir)

    def dress(person, garment_file, category):
        out = pipe(person_image=person, garment_image=on_white(os.path.join(G, garment_file)), category=category,
                   garment_photo_type="flat-lay", num_timesteps=args.steps, seed=args.seed)
        return out.images[0]

    for dept, d in DEPTS.items():
        if args.only and dept != args.only:
            continue
        out_dir = os.path.join(ROOT, "looks", dept)
        os.makedirs(out_dir, exist_ok=True)
        save = lambda im, key: (im.save(os.path.join(out_dir, key + ".webp"), "WEBP", quality=90), print("wrote", dept, key))
        person = on_white(os.path.join(TOOLS, "mannequins", d["mannequin"]))
        size = None
        for top in d["tops"]:
            worn = dress(person, TOPS[top], "tops")
            size = worn.size
            save(worn, top)
            for bottom in d["bottoms"]:
                save(dress(worn, BOTTOMS[bottom], "bottoms"), "+".join(sorted([top, bottom])))
        for bottom in d["bottoms"]:
            save(dress(person, BOTTOMS[bottom], "bottoms"), bottom)
        for one in d["one"]:
            save(dress(person, ONE_PIECES[one], "one-pieces"), one)
        if size:
            save(person.resize(size, Image.LANCZOS), "bare")
            print(f"{dept}: pictures are {size[0]} x {size[1]}; set w and h for '{dept}' in data/fitted-looks.js to match")


if __name__ == "__main__":
    main()
