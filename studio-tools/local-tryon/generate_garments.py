#!/usr/bin/env python3
"""Generate garment product pictures on your own GPU with Stable Diffusion XL (free, commercial use allowed
under its OpenRAIL++ licence), then cut each one out onto a transparent background.

Writes studio-tools/garments-new/<id>-a.png and <id>-b.png (two tries per garment, to pick the better one)
and a contact sheet. NOT YET RUN: written without a GPU to test on.
"""
import argparse, os
import torch
from PIL import Image
from diffusers import StableDiffusionXLPipeline
from rembg import remove, new_session

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "garments-new")

STYLE = ("professional e-commerce product photo of a single {what}, ghost mannequin, invisible mannequin, straight front view, "
         "garment shown in its worn shape with sleeves hanging slightly away from the body, centered, whole garment in frame, "
         "plain pure white background, soft even studio lighting, photorealistic fabric texture, high detail")
NEGATIVE = "person, model, face, hands, legs, mannequin, hanger, text, logo, brand label, watermark, multiple garments, folded, wrinkled pile, shadow, cropped, blurry"

# id, department (w/m), try-on category, description
GARMENTS = [
    ("tr-brown-crewneck", "w", "tops", "bark brown cashmere crew-neck sweater with long sleeves and ribbed cuffs and hem, relaxed hip-length fit"),
    ("tr-fairisle-sweater", "w", "tops", "ivory chunky wool Fair Isle sweater with a multicolour patterned yoke, crew neck, long sleeves"),
    ("tr-sherpa-jacket", "w", "tops", "black sherpa fleece zip-up jacket with a cream Fair Isle pattern across the chest, stand collar, hip length"),
    ("tr-barrel-jeans", "w", "bottoms", "pair of mid-blue barrel-leg jeans, mid rise, full length, legs curving outward at the knee and tapering to the ankle"),
    ("tr-lace-skirt", "w", "bottoms", "black lace midi skirt, slim straight line to mid-calf, scalloped lace hem"),
    ("tr-pinstripe-trousers", "w", "bottoms", "pair of grey pinstripe pleated wide-leg trousers, high waist, full length"),
    ("tr-wrap-coat", "w", "one-pieces", "dark chocolate brown wool wrap coat, calf length, tied at the waist with a matching sash belt, no buttons"),
    ("tr-velvet-dress", "w", "one-pieces", "black velvet maxi dress with thin straps and black lace trim at the neckline and hem"),
    ("tr-camel-coat", "w", "one-pieces", "camel wool double-breasted long coat with wide notched lapels, mid-calf length"),
    ("tr-peacoat", "m", "tops", "brown boxy wool peacoat, double-breasted, wide collar, hip length"),
    ("tr-leather-blouson", "m", "tops", "dark brown soft leather blouson jacket, zip front, ribbed hem and cuffs"),
    ("tr-wool-bomber", "m", "tops", "dark grey wool bomber jacket, zip front, ribbed collar, cuffs and hem"),
    ("tr-fatigue-trousers", "m", "bottoms", "pair of olive herringbone cotton fatigue trousers, straight leg, patch front pockets"),
    ("tr-corduroy-trousers", "m", "bottoms", "pair of brown wide-leg corduroy trousers, full length"),
    ("tr-rugby-sweater", "m", "tops", "navy and cream horizontal striped wool rugby sweater with a white collar, long sleeves"),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=35)
    ap.add_argument("--tries", type=int, default=2, help="pictures per garment")
    ap.add_argument("--only", help="generate just this garment id")
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)

    pipe = StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
    pipe.to("cuda")
    cutter = new_session("isnet-general-use")

    thumbs = []
    for gid, dept, cat, what in GARMENTS:
        if args.only and gid != args.only:
            continue
        tall = cat != "tops"  # trousers, skirts, dresses and long coats need a tall frame
        w, h = (832, 1216) if tall else (1024, 1024)
        for t in range(args.tries):
            seed = 1000 + 37 * t + sum(map(ord, gid))
            img = pipe(prompt=STYLE.format(what=what), negative_prompt=NEGATIVE, width=w, height=h, num_inference_steps=args.steps,
                       guidance_scale=7.0, generator=torch.Generator("cuda").manual_seed(seed)).images[0]
            cut = remove(img, session=cutter)           # transparent background
            box = cut.getbbox()
            if box:
                cut = cut.crop(box)
            name = f"{gid}-{'ab'[t] if t < 2 else t}.png"
            cut.save(os.path.join(OUT, name))
            print("wrote", name, cut.size)
            th = Image.new("RGB", (260, 380), "white")
            c = cut.copy(); c.thumbnail((250, 370))
            th.paste(c, ((260 - c.width) // 2, (380 - c.height) // 2), c)
            thumbs.append(th)
    if thumbs:
        cols = 6
        sheet = Image.new("RGB", (260 * cols, 380 * ((len(thumbs) + cols - 1) // cols)), "white")
        for k, th in enumerate(thumbs):
            sheet.paste(th, ((k % cols) * 260, (k // cols) * 380))
        sheet.save(os.path.join(OUT, "_sheet.jpg"), quality=88)
        print("contact sheet:", os.path.join(OUT, "_sheet.jpg"))


if __name__ == "__main__":
    main()
