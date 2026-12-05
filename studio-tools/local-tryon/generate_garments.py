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

# Shoes and hats: id, department (w/m/u), kind, description. They get their own framing and prompt.
SHOE_STYLE = ("professional e-commerce product photo of one pair of {what}, both shoes side by side at a three-quarter angle, "
              "toes pointing left, centered, whole pair in frame, plain pure white background, soft even studio lighting, "
              "photorealistic material texture, sharp focus, high detail")
HAT_STYLE = ("professional e-commerce still-life product photo of a single empty {what}, lying on its own on a plain white surface, "
             "nobody wearing it, three-quarter view from slightly above, centered, whole hat in frame, plain pure white background, "
             "soft even studio lighting, photorealistic material texture, sharp focus, high detail")
ACC_NEGATIVE = "person, woman, man, portrait, model, face, head, bust, hair, neck, shoulders, hands, legs, feet, mannequin, mannequin head, text, logo, brand label, watermark, box, packaging, shadow, cropped, blurry, extra shoes"
ACCESSORIES = [
    ("sh-aerobic-sneaker", "w", "shoes", "slim low-top 1980s aerobics-style sneakers in optic white soft lambskin leather, rounded toe, thin flat cupsole, plain lace-up front"),
    ("sh-kitten-pump", "w", "shoes", "black lambskin kitten-heel pumps with a sharp pointed toe, low-cut vamp and a thin low heel, completely plain"),
    ("sh-sock-boot", "w", "shoes", "empty black knee-high stretch leather boots standing upright on their own, slim shaft, slim square toe and a low kitten heel, nobody wearing them"),
    ("sh-penny-loafer", "w", "shoes", "classic black polished leather penny loafers, rounded moc toe with raised apron stitching, slotted strap across the vamp, low stacked heel"),
    ("sh-jazz-flat", "w", "shoes", "soft black leather jazz-shoe style ballet flats, low-cut, thin flat sole, short lace-up front"),
    ("sh-boat-shoe", "m", "shoes", "two-tone cinnamon and sand calfskin boat shoes, moc toe with raised stitched apron, leather lace threaded around the collar, low flat sole"),
    ("sh-moc-derby", "m", "shoes", "chunky dark brown full-grain leather derby shoes, round toe, two eyelets, raised hand-stitched apron seam, thick rubber lug sole"),
    ("sh-three-eye-derby", "m", "shoes", "black smooth polished leather lace-up derby shoes with three eyelets, round toe, yellow stitching around the sole edge, thick black rubber sole"),
    ("sh-suede-clog", "m", "shoes", "taupe suede closed-toe backless clogs, round toe, single strap with a metal pin buckle, contoured cork footbed with visible cork sidewall"),
    ("sh-canvas-plimsoll", "m", "shoes", "black canvas low-profile lace-up plimsoll sneakers, rounded toe, metal eyelets, white rubber stripe around a thin flat sole"),
    ("ht-shearling-trapper", "w", "hat", "black wool trapper hat with fluffy shearling lining, soft rounded crown, turned-up front flap, two long fluffy ear flaps hanging down"),
    ("ht-pillbox", "w", "hat", "cream shearling pillbox hat, brimless flat-topped cylinder with straight sides, short plush texture"),
    ("ht-nylon-bucket", "u", "hat", "jet black matte nylon bucket hat, flat-topped round crown, short downward-sloping stitched brim"),
    ("ht-wax-trapper", "m", "hat", "olive waxed cotton trapper hat with a short peak and pile-lined ear flaps tied up over the crown"),
    ("ht-flat-cap", "u", "hat", "dark grey felted wool flat cap, low rounded one-piece crown curving into a short stiff peak"),
    ("ht-balaclava", "m", "hat", "black ribbed knit balaclava hood covering head and neck with an open face"),
    ("ht-beret", "w", "hat", "beige felted wool beret, soft flat round shape with a narrow fitted band and a small stalk at the centre top"),
    ("ht-baseball-cap", "u", "hat", "royal blue structured baseball cap with a curved peak and an orange top button, plain front panels"),
    ("ht-cuffed-beanie", "u", "hat", "brown chunky rib-knit beanie with a deep fold-up cuff"),
    ("ht-faux-fur", "w", "hat", "dark brown fluffy long-pile faux-fur pull-on hat, brimless and rounded"),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=35)
    ap.add_argument("--tries", type=int, default=2, help="pictures per garment")
    ap.add_argument("--only", help="generate just these ids, separated by commas")
    ap.add_argument("--set", choices=["clothes", "accessories"], default="clothes", help="clothes (default) or the shoes and hats")
    args = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)

    pipe = StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", torch_dtype=torch.float16, variant="fp16", use_safetensors=True)
    pipe.to("cuda")
    cutter = new_session("isnet-general-use")

    thumbs = []
    items = GARMENTS if args.set == "clothes" else ACCESSORIES
    for gid, dept, cat, what in items:
        if args.only and gid not in args.only.split(","):
            continue
        tall = cat not in ("tops", "shoes", "hat")  # trousers, skirts, dresses and long coats need a tall frame
        w, h = (832, 1216) if tall else (1024, 1024)
        style = SHOE_STYLE if cat == "shoes" else HAT_STYLE if cat == "hat" else STYLE
        negative = ACC_NEGATIVE if cat in ("shoes", "hat") else NEGATIVE
        for t in range(args.tries):
            seed = 1000 + 37 * t + sum(map(ord, gid))
            img = pipe(prompt=style.format(what=what), negative_prompt=negative, width=w, height=h, num_inference_steps=args.steps,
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
        sheet_name = "_sheet.jpg" if args.set == "clothes" else "_sheet-accessories.jpg"
        sheet.save(os.path.join(OUT, sheet_name), quality=88)
        print("contact sheet:", os.path.join(OUT, sheet_name))


if __name__ == "__main__":
    main()
