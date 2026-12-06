#!/usr/bin/env python3
"""Paint realistic hairstyles onto the mannequins' heads on your own GPU (Stable Diffusion XL inpainting).

For each gender, the head-and-shoulders area of the medium mannequin is repainted wearing each hairstyle in
each colour, three versions each. The blank face is left untouched. Results go to
studio-tools/hair-fitted/<w|m>/<style>-<colour>-<a|b|c>.png with the area's position in boxes.json; the
studio later cuts the hair out and layers it onto every body type.
The hair shape is blocked in with the hair colour first, so the model paints real hair of that length and colour
instead of leaving the head bald or grey; everything outside the hair area is kept exactly as it was.
"""
import argparse, json, os
import numpy as np
try:
    import torch
    from diffusers import StableDiffusionXLInpaintPipeline
except ImportError:      # only needed for painting, not for --preview
    torch = None
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
BODIES_DIR = os.path.join(TOOLS, "mannequins", "bodies")
OUT = os.path.join(TOOLS, "hair-fitted")

# style id -> (description, shape). Shape, in head measures: side = how far the hair stands out from the centre
# (0.5 = the head's own edge), up = height above the scalp, down = where the sides end (0 = top of head, 1 = chin),
# long = how far below the chin the lengths fall, curl = bumpy outline, tail = a ponytail over one shoulder.
STYLES = {
    "w": {
        "long-straight": ("long sleek straight hair with a centre parting, smooth and glossy, falling over the front of both shoulders down to the chest",
                          dict(side=0.62, up=0.07, down=1.0, long=1.15)),
        "long-wavy": ("long hair in soft loose waves with a centre parting, falling over both shoulders down to the chest",
                      dict(side=0.68, up=0.09, down=1.0, long=1.1, curl=0.5)),
        "bob": ("a blunt chin-length bob with a centre parting, smooth and full, ends curving in at the jaw",
                dict(side=0.68, up=0.08, down=1.04)),
        "pixie": ("a short pixie cut with a soft side-swept fringe, tapered at the sides and nape",
                  dict(side=0.57, up=0.08, down=0.55)),
        "ponytail": ("a sleek ponytail, hair pulled smoothly back off the face, the long tail brought forward over one shoulder",
                     dict(side=0.55, up=0.06, down=0.5, tail=1.0)),
        "curly": ("shoulder-length defined springy curls with lots of volume and a side parting",
                  dict(side=0.85, up=0.16, down=1.0, long=0.45, curl=1.0)),
    },
    "m": {
        "crew-cut": ("a short neat crew cut, even short length on top, tapered short at the sides", dict(side=0.53, up=0.04, down=0.42)),
        "textured-crop": ("a short textured crop, messy matte texture on top with a short fringe, faded short sides",
                          dict(side=0.54, up=0.10, down=0.42, curl=0.3)),
        "side-part": ("a classic side parting, neatly combed short hair with a tapered side", dict(side=0.55, up=0.08, down=0.46)),
        "slicked-back": ("medium-length hair combed straight back off the forehead with a slight shine, short tapered sides",
                         dict(side=0.55, up=0.11, down=0.46)),
        "wavy-medium": ("medium-length loose wavy hair, tousled, covering the tops of the ears", dict(side=0.63, up=0.12, down=0.62, curl=0.5)),
        "curly-short": ("short tight natural curls on top with faded short sides", dict(side=0.56, up=0.13, down=0.42, curl=0.8)),
    },
}
COLOURS = {"black": ("jet black", (28, 24, 24)), "brown": ("dark chestnut brown", (92, 58, 36)),
           "blonde": ("golden blonde", (206, 168, 104)), "red": ("auburn red", (140, 62, 32))}
PROMPT = ("a hairdresser's display wig on a faceless mannequin head, front view: {colour} hair, {style}. "
          "Thick, full, healthy hair with natural volume at the roots, individual strands and soft highlights visible, natural hairline. "
          "Studio photo of head and shoulders, pure white background, soft even lighting, photorealistic, sharp focus")
NEGATIVE = ("grey hair, silver hair, white hair, bald, bald head, hairless, shaved head, thin hair, sparse hair, receding hairline, helmet hair, plastic hair, painted hair, "
            "face, eyes, eyebrows, nose, mouth, lips, makeup, skin, human, person, hat, cap, headband, text, logo, "
            "hair covering the face, enlarged head, elongated head, deformed, blurry, cropped")
# A model trained specifically for filling in a masked area: it keeps what is outside the mask and paints the inside to match,
# which the general model did badly (bald or reshaped heads).
MODEL = "diffusers/stable-diffusion-xl-1.0-inpainting-0.1"
CROP = 768       # head-and-shoulders area in the 1074 x 2000 mannequin picture
GEN = 1024       # the same area enlarged for the image model


def head_area(img, shape, rgb):
    """Crop box around the head, the area hair may be painted in (never the face), and the mannequin with a rough
    hair-coloured shape already blocked in. The image model starts from that shape, so it paints real hair of that
    length and colour instead of leaving the head bald or grey; the head itself is never repainted."""
    a = np.asarray(img.convert("RGB")).min(-1) < 238
    ys = np.where(a.any(1))[0]
    top = int(ys[0])
    wid = a.sum(1)
    ym = top + int(np.argmax(wid[top:top + 230]))          # widest row of the head
    hw = int(wid[ym])
    xs = np.where(a[ym])[0]
    cx = int((xs[0] + xs[-1]) // 2)
    neck = ym + int(np.argmin(wid[ym:ym + 200]))            # narrowest row of the neck
    chin = neck - 18
    hh = chin - top
    x0 = max(0, min(img.width - CROP, cx - CROP // 2))
    y0 = max(0, top - 120)
    side, up, down = shape["side"] * hw, shape["up"] * hh, top + shape["down"] * hh
    m = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(m)
    crown = top + hh * 0.42
    d.ellipse([cx - side, top - up, cx + side, 2 * crown - (top - up)], fill=255)          # over the scalp
    d.rectangle([cx - side, crown, cx + side, max(crown, down - side * 0.25)], fill=255)                # down the sides
    d.ellipse([cx - side, min(crown, down - side * 0.9), cx + side, down], fill=255)
    low = None
    if shape.get("long"):                                                                    # lengths over the shoulders
        low = chin + shape["long"] * hh
        for sgn in (-1, 1):
            d.polygon([(cx + sgn * side, crown), (cx + sgn * side * 1.12, low - 30), (cx + sgn * side * 0.95, low),
                       (cx + sgn * hw * 0.36, low), (cx + sgn * hw * 0.30, chin)], fill=255)
    if shape.get("tail"):                                                                    # ponytail over one shoulder
        low = chin + shape["tail"] * hh
        d.polygon([(cx + hw * 0.30, top + hh * 0.7), (cx + hw * 0.62, top + hh * 0.75), (cx + hw * 0.66, low - 20),
                   (cx + hw * 0.5, low), (cx + hw * 0.34, low - 20)], fill=255)
    if shape.get("curl"):                                                                    # uneven, curly outline
        rng = np.random.default_rng(7)
        edge = np.argwhere(np.asarray(m.filter(ImageFilter.FIND_EDGES)) > 0)
        r = hw * 0.07 * shape["curl"] + 4
        for y, x in edge[rng.choice(len(edge), size=min(len(edge), 90), replace=False)]:
            d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    face = Image.new("L", img.size, 0)
    fd = ImageDraw.Draw(face)
    fd.ellipse([cx - hw * 0.36, top + hh * 0.27, cx + hw * 0.36, chin + 6], fill=255)        # the face
    fd.rectangle([cx - hw * 0.30, chin - hh * 0.25, cx + hw * 0.30, (low or chin) + 40], fill=255)   # chin, neck, chest
    shape_m = ImageChops.subtract(m, face)
    # the model may paint a little beyond the blocked-in shape, for a natural outline
    paint = ImageChops.subtract(shape_m.filter(ImageFilter.MaxFilter(25)), face)
    # block the shape in: the hair colour with darker and lighter strands
    rng = np.random.default_rng(11)
    streak = rng.normal(0, 1, (img.height // 4, img.width))
    streak = np.repeat(streak, 4, 0)[:img.height]
    streak = np.asarray(Image.fromarray(np.uint8(np.clip(streak * 40 + 128, 0, 255))).filter(ImageFilter.GaussianBlur(1.5)), float) - 128
    col = np.clip(np.array(rgb, float)[None, None] * (1 + streak[..., None] / 190) + streak[..., None] * 0.35, 0, 255).astype(np.uint8)
    blocked = Image.composite(Image.fromarray(col), img.convert("RGB"), shape_m.filter(ImageFilter.GaussianBlur(5)))
    return (x0, y0, x0 + CROP, y0 + CROP), paint, blocked, dict(top=top, cx=cx, head_w=hw, chin=chin)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=35)
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--only-dept", choices=["w", "m"])
    ap.add_argument("--only-style", help="style ids separated by commas")
    ap.add_argument("--only-colour", help="colour ids separated by commas")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--strength", type=float, default=0.9, help="lower keeps the blocked-in shape more closely")
    ap.add_argument("--preview", action="store_true", help="only save the blocked-in shapes, without the image model")
    args = ap.parse_args()

    pipe = None
    if not args.preview:
        print("Loading the inpainting model (about 7 GB download the first time)...", flush=True)
        pipe = StableDiffusionXLInpaintPipeline.from_pretrained(MODEL, torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
        pipe.to("cuda")
    os.makedirs(OUT, exist_ok=True)
    boxes_path = os.path.join(OUT, "boxes.json")
    boxes = json.load(open(boxes_path)) if os.path.exists(boxes_path) else {}
    thumbs = []
    for dept in ("w", "m"):
        if args.only_dept and dept != args.only_dept:
            continue
        src = Image.open(os.path.join(BODIES_DIR, f"{dept}-regular.png")).convert("RGB")
        os.makedirs(os.path.join(OUT, dept), exist_ok=True)
        for sid, (what, shape) in STYLES[dept].items():
            if args.only_style and sid not in args.only_style.split(","):
                continue
            for cid, (colour, rgb) in COLOURS.items():
                if args.only_colour and cid not in args.only_colour.split(","):
                    continue
                box, mask, blocked, geo = head_area(src, shape, rgb)
                boxes[dept] = dict(box=list(box), **geo)
                crop = blocked.crop(box).resize((GEN, GEN), Image.LANCZOS)
                mcrop = mask.crop(box).resize((GEN, GEN), Image.LANCZOS)
                if args.preview:
                    thumbs.append(blocked.crop(box).resize((192, 192)))
                    continue
                for t in range(args.tries):
                    path = os.path.join(OUT, dept, f"{sid}-{cid}-{'abcdef'[t]}.png")
                    if os.path.exists(path) and not args.force:
                        continue
                    seed = 3000 + 101 * t + sum(map(ord, sid + cid + dept))
                    out = pipe(prompt=PROMPT.format(colour=colour, style=what), negative_prompt=NEGATIVE, image=crop, mask_image=mcrop,
                               width=GEN, height=GEN, strength=args.strength, guidance_scale=8.0, num_inference_steps=args.steps,
                               generator=torch.Generator("cuda").manual_seed(seed)).images[0]
                    out = out.resize((CROP, CROP), Image.LANCZOS)
                    # Outside the painted area the mannequin stays exactly as it was: the head and face cannot be altered.
                    keep = mask.crop(box).filter(ImageFilter.GaussianBlur(3))
                    out = Image.composite(out, src.crop(box), keep)
                    out.save(path)
                    print("wrote", dept, sid, cid, "abcdef"[t], flush=True)
                    thumbs.append(out.resize((192, 192)))
        json.dump(boxes, open(boxes_path, "w"), indent=1)
    if thumbs:
        cols = 12
        sheet = Image.new("RGB", (192 * cols, 192 * ((len(thumbs) + cols - 1) // cols)), "white")
        for k, th in enumerate(thumbs):
            sheet.paste(th, ((k % cols) * 192, (k // cols) * 192))
        name = "_shapes.jpg" if args.preview else "_sheet.jpg"
        sheet.save(os.path.join(OUT, name), quality=88)
        print("contact sheet:", os.path.join(OUT, name))


if __name__ == "__main__":
    main()
