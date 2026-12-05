#!/usr/bin/env python3
"""Paint realistic hairstyles onto the mannequins' heads on your own GPU (Stable Diffusion XL inpainting).

For each gender, the head-and-shoulders area of the medium mannequin is repainted wearing each hairstyle in
each colour, three versions each. The blank face is left untouched. Results go to
studio-tools/hair-fitted/<w|m>/<style>-<colour>-<a|b|c>.png with the area's position in boxes.json; the
studio later cuts the hair out and layers it onto every body type.
NOT YET RUN: written without a GPU to test on.
"""
import argparse, json, os
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFilter
from diffusers import StableDiffusionXLInpaintPipeline

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
BODIES_DIR = os.path.join(TOOLS, "mannequins", "bodies")
OUT = os.path.join(TOOLS, "hair-fitted")

# style id -> (description, reaches below the chin?)
STYLES = {
    "w": {
        "long-straight": ("long straight hair with a centre parting, falling past the shoulders", True),
        "long-wavy": ("long loose wavy hair falling past the shoulders", True),
        "bob": ("a sleek chin-length bob haircut", False),
        "pixie": ("a short pixie haircut", False),
        "ponytail": ("hair pulled back into a high ponytail", False),
        "curly": ("voluminous shoulder-length curly hair", True),
    },
    "m": {
        "crew-cut": ("a short neat crew cut", False),
        "textured-crop": ("a short textured crop haircut with a little length on top", False),
        "side-part": ("a classic short side-parted haircut", False),
        "slicked-back": ("medium-length hair slicked back", False),
        "wavy-medium": ("medium-length wavy hair covering the ears", False),
        "curly-short": ("short curly hair", False),
    },
}
COLOURS = {"black": "jet black", "brown": "dark chestnut brown", "blonde": "golden blonde", "red": "auburn red"}
PROMPT = ("studio photo, straight front view of the head and shoulders of a glossy light grey faceless mannequin wearing a wig: "
          "{colour} {style}, realistic natural hair with fine strands, the face is a smooth blank grey surface, "
          "pure white background, soft even studio lighting, photorealistic, sharp focus")
NEGATIVE = ("face, eyes, eyebrows, nose, mouth, lips, makeup, skin, human, person, hat, cap, headband, text, logo, "
            "hair covering the face, deformed, blurry, cropped")
CROP = 768       # head-and-shoulders area in the 1074 x 2000 mannequin picture
GEN = 1024       # the same area enlarged for the image model


def head_area(img, long_hair):
    """Crop box around the head, and the mask of where hair may be painted (never the face)."""
    a = np.asarray(img.convert("RGB")).min(-1) < 238
    ys = np.where(a.any(1))[0]
    top = int(ys[0])
    wid = a.sum(1)
    ym = top + int(np.argmax(wid[top:top + 230]))          # widest row of the head
    head_w = int(wid[ym])
    xs = np.where(a[ym])[0]
    cx = int((xs[0] + xs[-1]) // 2)
    neck = ym + int(np.argmin(wid[ym:ym + 200]))            # narrowest row of the neck
    chin = neck - 18
    head_h = chin - top
    x0 = max(0, min(img.width - CROP, cx - CROP // 2))
    y0 = max(0, top - 120)
    m = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(m)
    # around and above the head
    d.ellipse([cx - head_w * 0.95, top - 95, cx + head_w * 0.95, chin + 25], fill=255)
    if long_hair:   # down both sides to the chest
        low = chin + int(head_h * 1.25)
        d.rounded_rectangle([cx - head_w * 1.2, ym, cx + head_w * 1.2, low], radius=40, fill=255)
        d.rectangle([cx - head_w * 0.34, chin - 5, cx + head_w * 0.34, low + 5], fill=0)     # keep the neck and chest
    # never the face
    d.ellipse([cx - head_w * 0.36, top + head_h * 0.27, cx + head_w * 0.36, chin + 6], fill=0)
    m = m.filter(ImageFilter.GaussianBlur(4)).point(lambda v: 255 if v > 110 else 0)
    return (x0, y0, x0 + CROP, y0 + CROP), m, dict(top=top, cx=cx, head_w=head_w, chin=chin)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=35)
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--only-dept", choices=["w", "m"])
    ap.add_argument("--only-style", help="style ids separated by commas")
    ap.add_argument("--only-colour", help="colour ids separated by commas")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    pipe = StableDiffusionXLInpaintPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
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
        for sid, (what, long_hair) in STYLES[dept].items():
            if args.only_style and sid not in args.only_style.split(","):
                continue
            box, mask, geo = head_area(src, long_hair)
            boxes[dept] = dict(box=list(box), **geo)
            crop = src.crop(box).resize((GEN, GEN), Image.LANCZOS)
            mcrop = mask.crop(box).resize((GEN, GEN), Image.LANCZOS)
            for cid, colour in COLOURS.items():
                if args.only_colour and cid not in args.only_colour.split(","):
                    continue
                for t in range(args.tries):
                    path = os.path.join(OUT, dept, f"{sid}-{cid}-{'abcdef'[t]}.png")
                    if os.path.exists(path) and not args.force:
                        continue
                    seed = 3000 + 101 * t + sum(map(ord, sid + cid + dept))
                    out = pipe(prompt=PROMPT.format(colour=colour, style=what), negative_prompt=NEGATIVE, image=crop, mask_image=mcrop,
                               width=GEN, height=GEN, strength=0.99, guidance_scale=8.0, num_inference_steps=args.steps,
                               generator=torch.Generator("cuda").manual_seed(seed)).images[0]
                    out = out.resize((CROP, CROP), Image.LANCZOS)
                    out.save(path)
                    print("wrote", dept, sid, cid, "abcdef"[t], flush=True)
                    thumbs.append(out.resize((192, 192)))
        json.dump(boxes, open(boxes_path, "w"), indent=1)
    if thumbs:
        cols = 12
        sheet = Image.new("RGB", (192 * cols, 192 * ((len(thumbs) + cols - 1) // cols)), "white")
        for k, th in enumerate(thumbs):
            sheet.paste(th, ((k % cols) * 192, (k // cols) * 192))
        sheet.save(os.path.join(OUT, "_sheet.jpg"), quality=88)
        print("contact sheet:", os.path.join(OUT, "_sheet.jpg"))


if __name__ == "__main__":
    main()
