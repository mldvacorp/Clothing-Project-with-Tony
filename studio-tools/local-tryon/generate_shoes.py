#!/usr/bin/env python3
"""Paint each shoe onto each mannequin's feet on your own GPU (Stable Diffusion XL inpainting).

The try-on model only dresses tops, bottoms and one-pieces, so shoes get their own step: for every body
type and every shoe, the feet area of the undressed mannequin is repainted wearing that shoe. The result
is saved as a small picture of the feet area in studio-tools/shoes-fitted/<body>/<shoe>.png, with the
position of that area in boxes.json. The studio later layers it over any outfit.
NOT YET RUN: written without a GPU to test on.
"""
import argparse, json, os
import numpy as np
import torch
from PIL import Image, ImageFilter
from diffusers import StableDiffusionXLInpaintPipeline

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
BODIES_DIR = os.path.join(TOOLS, "mannequins", "bodies")
OUT = os.path.join(TOOLS, "shoes-fitted")

# shoe id -> how it looks on the foot
SHOES = {
    "sh-aerobic-sneaker": "white leather low-top sneakers with white laces and thin flat white soles",
    "sh-kitten-pump": "jet black matte leather pointed-toe court shoes with a low heel",
    "sh-penny-loafer": "jet black polished leather penny loafers",
    "sh-jazz-flat": "plain jet black leather flat slip-on shoes with round toes and thin flat soles",
    "sh-boat-shoe": "brown and cream leather boat shoes with cream laces",
    "sh-moc-derby": "dark brown leather lace-up derby shoes with thick black lug soles",
    "sh-three-eye-derby": "black polished leather lace-up derby shoes with thick black soles",
    "sh-suede-clog": "taupe suede closed-toe clogs with a buckle strap and cork soles",
    "sh-canvas-plimsoll": "black canvas lace-up sneakers with white laces and white rubber soles",
}
DEPT = {"sh-aerobic-sneaker": "w", "sh-kitten-pump": "w", "sh-penny-loafer": "w", "sh-jazz-flat": "w",
        "sh-boat-shoe": "m", "sh-moc-derby": "m", "sh-three-eye-derby": "m", "sh-suede-clog": "m", "sh-canvas-plimsoll": "m"}
PROMPT = ("studio photo, straight front view of the lower legs and feet of a glossy light grey mannequin standing still and wearing {what}, "
          "a matching pair, both feet flat on the floor and pointing straight at the camera, symmetrical, both shoes fully visible, "
          "pure white background, soft even studio lighting, photorealistic, sharp focus")
NEGATIVE = ("bare feet, toes, socks, trousers, side view, turned foot, tiptoe, pointe shoes, ribbons, stiletto, mismatched shoes, "
            "silver, metallic, text, logo, floor shadow, extra feet, extra shoes, deformed, blurry, cropped")
BODY_TYPES = ["slim", "lean", "regular", "full", "plus"]
CROP_W, CROP_H = 768, 512          # area around the feet, in the 1074 x 2000 mannequin picture
GEN_W, GEN_H = 1152, 768           # the same area enlarged for the image model


def feet_area(img):
    """Crop box around the feet, and the mask of what to repaint (feet and ankles, a little generous)."""
    a = np.asarray(img.convert("RGB")).min(-1) < 238
    ys = np.where(a.any(1))[0]
    bottom = int(ys[-1])
    xs = np.where(a[bottom - 150:bottom + 1].any(0))[0]
    cx = int((xs[0] + xs[-1]) // 2)
    x0 = max(0, min(img.width - CROP_W, cx - CROP_W // 2))
    y0 = max(0, min(img.height - CROP_H, bottom + 40 - CROP_H))
    mask = np.zeros(a.shape, bool)
    top = bottom - 175                                  # from just above the ankle down
    mask[top:bottom + 1] = a[top:bottom + 1]
    m = Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.MaxFilter(61))   # room for soles and toe shapes
    return (x0, y0, x0 + CROP_W, y0 + CROP_H), m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=35)
    ap.add_argument("--only-body", help="e.g. w-regular or m-plus")
    ap.add_argument("--only-shoe", help="shoe ids separated by commas")
    ap.add_argument("--force", action="store_true", help="redo pictures that already exist")
    ap.add_argument("--tries", type=int, default=3, help="versions per shoe and body, to pick the best")
    args = ap.parse_args()

    pipe = StableDiffusionXLInpaintPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
    pipe.to("cuda")
    boxes_path = os.path.join(OUT, "boxes.json")
    boxes = json.load(open(boxes_path)) if os.path.exists(boxes_path) else {}
    thumbs = []
    for dept in ("w", "m"):
        for body in BODY_TYPES:
            name = f"{dept}-{body}"
            if args.only_body and name != args.only_body:
                continue
            src = Image.open(os.path.join(BODIES_DIR, name + ".png")).convert("RGB")
            box, mask = feet_area(src)
            boxes[name] = list(box)
            crop = src.crop(box).resize((GEN_W, GEN_H), Image.LANCZOS)
            mcrop = mask.crop(box).resize((GEN_W, GEN_H), Image.LANCZOS)
            os.makedirs(os.path.join(OUT, name), exist_ok=True)
            for sid, what in SHOES.items():
                if DEPT[sid] != dept or (args.only_shoe and sid not in args.only_shoe.split(",")):
                    continue
                for t in range(args.tries):
                    path = os.path.join(OUT, name, f"{sid}-{'abcdef'[t]}.png")
                    if os.path.exists(path) and not args.force:
                        continue
                    seed = 2000 + 101 * t + sum(map(ord, sid + name))
                    out = pipe(prompt=PROMPT.format(what=what), negative_prompt=NEGATIVE, image=crop, mask_image=mcrop, width=GEN_W, height=GEN_H,
                               strength=0.99, guidance_scale=8.0, num_inference_steps=args.steps, generator=torch.Generator("cuda").manual_seed(seed)).images[0]
                    out = out.resize((CROP_W, CROP_H), Image.LANCZOS)
                    out.save(path)
                    print("wrote", name, sid, "abcdef"[t], flush=True)
                    thumbs.append(out.resize((384, 256)))
            json.dump(boxes, open(boxes_path, "w"), indent=1)
    if thumbs:
        cols = 6
        sheet = Image.new("RGB", (384 * cols, 256 * ((len(thumbs) + cols - 1) // cols)), "white")
        for k, th in enumerate(thumbs):
            sheet.paste(th, ((k % cols) * 384, (k // cols) * 256))
        sheet.save(os.path.join(OUT, "_sheet.jpg"), quality=88)
        print("contact sheet:", os.path.join(OUT, "_sheet.jpg"))


if __name__ == "__main__":
    main()
