#!/usr/bin/env python3
"""Cut the women's hairstyles out of the hairstyle sheet and fit them onto the studio mannequins.

The sheet is a grid of 10 rows x 12 columns of the same grey mannequin bust wearing a wig. Every cell is
lined up with the first by matching the mannequin's body, the hair is cut out (the mannequin and the white
background are dropped, nothing is repainted), and saved once at the sheet's own resolution. The browser
then lays the hair over the outfit picture, scaled to the head of the chosen body type, so the mannequin's
head and the hair itself are never redrawn.

  python3 build_hair.py SHEET [--upscaled N]

SHEET is the original sheet (or an upscaled copy: pass --upscaled 4 if it is 4x the original 896 px width).
Writes hair/w/<style>.webp, back-<style>.webp, thumbs-<style>.webp (one strip of colours per style),
hair/w/head-<body>.webp and data/hair.js.
"""
import argparse, json, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
from scipy.optimize import linear_sum_assignment

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "hair", "w")
BASE_W = 896                       # width of the sheet as first received; all geometry is kept in these units
ROWS = [(11, 122), (131, 244), (251, 365), (372, 484), (490, 601), (605, 719), (726, 843), (848, 963), (967, 1082), (1088, 1200)]
CW, CH = 75, 117.5                 # cell size cut around each bust, in base units
REF = (36.0, 34.75)
TOP = 6                            # extra rows cut above each cell, in base units                # centre of the mannequin's face in the first cell, in base units
# Rows of the sheet. Row 0 holds three looks: a blunt bob (columns 0-3), soft waves (4-10), sleek long (11).
STYLE_OF = {r: n for r, n in enumerate(["bob", "shag", "flip", "layers", "wolf", "bun", "lob", "side-flip", "braided-updo", "waves"])}
NAMES = {"bob": "Classic bob", "soft-waves": "Soft waves", "sleek": "Sleek long", "shag": "Textured shag", "flip": "Flipped bob",
         "layers": "Long layers", "wolf": "Wolf cut", "bun": "Top knot & fringe", "lob": "Straight lob",
         "side-flip": "Side-swept flip", "braided-updo": "Braided updo", "waves": "Long waves"}
ORDER = ["bob", "lob", "flip", "side-flip", "shag", "wolf", "layers", "waves", "soft-waves", "sleek", "bun", "braided-updo"]
# Named hair colours, each with the mid tone it has in the sheet. Every cut-out is named after the closest one
# (in perceived colour), and a style keeps only colours that look different from each other.
REFS = {"black": "151515", "espresso": "2a1d17", "dark-brown": "413125", "brown": "544539", "light-brown": "6e5844",
        "caramel": "88715a", "chestnut": "5f4232", "auburn": "4f2f23", "burgundy": "3f1f1f", "wine": "5e3434",
        "rose-pink": "8f6c62", "strawberry": "a77c67", "copper": "8a5636", "ash-brown": "675849",
        "silver-blonde": "a49686", "light-blonde": "c2b39c"}
COLOUR_NAMES = {"black": "Black", "espresso": "Espresso", "dark-brown": "Dark brown", "brown": "Brown",
                "light-brown": "Light brown", "caramel": "Caramel", "chestnut": "Chestnut", "auburn": "Auburn",
                "burgundy": "Burgundy", "wine": "Wine", "rose-pink": "Rose pink", "strawberry": "Strawberry",
                "copper": "Copper", "ash-brown": "Ash brown", "silver-blonde": "Silver blonde", "light-blonde": "Light blonde"}

def lab(rgb):
    c = np.array(rgb, float) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    x, y, z = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]) @ c / [0.9505, 1, 1.089]
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return np.array([116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))])

def name_colours(cells):
    """cells: [(rgb, payload)] of one style -> [(colour id, rgb, payload)], distinct colours only."""
    refs = {k: lab(tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))) for k, v in REFS.items()}
    kept = []
    for rgb, pay in cells:
        L = lab(rgb)
        if not any(np.linalg.norm(L - lab(k[0])) < 5 for k in kept):    # skip shades that look the same as one kept
            kept.append((rgb, pay))
    # give every kept shade its own name, choosing the names that fit the shades best overall
    keys = list(refs)
    cost = np.array([[np.linalg.norm(refs[k] - lab(rgb)) for k in keys] for rgb, _ in kept])
    rows, cols = linear_sum_assignment(cost)
    return [(keys[c], kept[r][0], kept[r][1]) for r, c in sorted(zip(rows, cols))]

def style_of(r, c):
    if r == 0:
        return "bob" if c <= 3 else ("soft-waves" if c <= 10 else "sleek")
    return STYLE_OF[r]

def segment(a, S=4):
    """Hair = anything that is neither white background nor smooth grey mannequin, kept if attached to the head."""
    mx, mn = a.max(-1), a.min(-1)
    chroma, lum = mx - mn, a.mean(-1)
    edges = np.asarray(Image.fromarray(lum.astype(np.uint8)).filter(ImageFilter.FIND_EDGES), float)
    tex = nd.uniform_filter(edges, 9)
    white = (mn > 226) & (chroma < 14)
    lab, _ = nd.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # The mannequin is neutral grey (colour spread 0-3), every hair colour, silver and platinum included, has a
    # clear tint (about 30); only black hair is as neutral, and it is far darker than the mannequin.
    grey = (chroma < 8) & (lum > 70)
    # With tinted hair, the mannequin's shadows and the hair colour it reflects (still close to neutral for how
    # light it is) go too.
    tinted = ~bg & (chroma >= 12)
    if tinted.sum() > 200 * S * S and np.median(chroma[tinted]) >= 18:
        strength = chroma / (lum + 1)
        # pale hair (silver, platinum) is only faintly tinted itself, so the cut-off follows the hair's own strength
        cutoff = min(0.16, 0.45 * float(np.median(strength[tinted])))
        grey |= (strength < cutoff) & (lum > 40)
    hair = nd.binary_opening(~bg & ~grey, iterations=1)
    # glossy highlights on dark hair look grey: fill small holes inside the hair (the face opening is far bigger)
    holes = nd.binary_fill_holes(hair) & ~hair
    lab, n = nd.label(holes)
    if n:
        sizes = nd.sum(holes, lab, range(1, n + 1))
        hair |= np.isin(lab, 1 + np.where(sizes < 12 * S * S)[0])
    lab, n = nd.label(hair)
    if n:
        sizes = nd.sum(hair, lab, range(1, n + 1))
        tops = nd.minimum(np.indices(hair.shape)[0], lab, range(1, n + 1))
        main = 1 + int(np.argmax([sz if t < hair.shape[0] * 0.45 else 0 for sz, t in zip(sizes, tops)]))
        # the main piece plus strands that broke off it, but not specks
        keep = [main] + [i + 1 for i, sz in enumerate(sizes) if sz > 30 * S * S and i + 1 != main]
        hair = np.isin(lab, keep)
    return hair, ~bg & ~hair, bg

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sheet")
    ap.add_argument("--upscaled", type=float, default=0, help="how many times bigger than the original 896 px sheet")
    args = ap.parse_args()
    img = Image.open(args.sheet).convert("RGB")
    S = img.width / BASE_W
    im = np.asarray(img).astype(float)
    cw, ch = round(CW * S), round(CH * S)

    def cut(r, c, dy=0, dx=0, m=0):
        y0, x0 = round(ROWS[r][0] * S) + dy - m, round(c * BASE_W / 12 * S) + dx - m
        a = np.full((ch + 2 * m, cw + 2 * m, 3), 255.0)
        ys, xs = max(0, y0), max(0, x0)
        ye, xe = min(im.shape[0], y0 + ch + 2 * m), min(im.shape[1], x0 + cw + 2 * m)
        a[ys - y0:ye - y0, xs - x0:xe - x0] = im[ys:ye, xs:xe]
        return a

    # 1. line every cell up with the first, using the mannequin's body below the hair
    M = round(6 * S)
    ref_h, ref_m, _ = segment(cut(0, 0), S)
    sel = np.zeros_like(ref_m); sel[int(ch * 0.55):ch - round(2.5 * S), round(5 * S):cw - round(5 * S)] = True
    step = max(1, round(S / 2))
    shifts = {}
    for r in range(10):
        for c in range(12):
            h, m, _ = segment(cut(r, c, m=M), S)
            best = (2, 0, 0)
            for dy in range(-M, M + 1, step):
                for dx in range(-M, M + 1, step):
                    mm = m[M + dy:M + dy + ch, M + dx:M + dx + cw]; hh = h[M + dy:M + dy + ch, M + dx:M + dx + cw]
                    ok = sel & ~hh & ~ref_h
                    e = (mm[ok] != ref_m[ok]).mean()
                    if e < best[0]: best = (e, dy, dx)
            shifts[(r, c)] = best[1:]
    print("cells lined up", flush=True)

    # 2. cut out the hair of every cell
    os.makedirs(OUT, exist_ok=True)
    styles = {}
    for r in range(10):
        for c in range(12):
            dy, dx = shifts[(r, c)]
            # cut with a few extra rows on top (the white gutter between rows), so the crown is never clipped
            T = round(TOP * S)
            a = np.concatenate([cut(r, c, dy - T, dx)[:T], cut(r, c, dy, dx)], 0)
            h, _, bg = segment(a, S)
            # anything in the extra rows that is not attached to this bust belongs to the row above
            lab, n = nd.label(h)
            if n:
                for i in range(1, n + 1):
                    if np.where(lab == i)[0].max() < T + round(4 * S): h[lab == i] = False
            soft = np.asarray(Image.fromarray((h * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.3 * S)), float) / 255
            alpha = np.where(bg, np.minimum(soft, h), np.maximum(soft * (~bg), h))
            # edge pixels are mixed with the white background or the grey mannequin: take the colour of the
            # nearest pixel inside the hair, so no light rim shows on the darker outfits
            col = a
            inner = nd.binary_erosion(h, iterations=max(1, round(0.5 * S)))
            if inner.any():
                _, (iy, ix) = nd.distance_transform_edt(~inner, return_indices=True)
                edge = ~inner
                col = a.copy(); col[edge] = a[iy[edge], ix[edge]]
            ys, xs = np.where(alpha > 0.02)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            px = a[h]
            lum = px.mean(-1); lo, hi = np.percentile(lum, [50, 85])
            rgb = tuple(int(v) for v in px[(lum >= lo) & (lum <= hi)].mean(0))   # the hair's mid tone, not its shadows
            st = style_of(r, c)
            rgba = np.dstack([col, alpha * 255]).astype(np.uint8)[y0:y1, x0:x1]
            # Hair behind the head: our mannequin's head is a little rounder than the sheet's, so where the face
            # opening is wider than our head the hair behind it shows (a shaded copy of the hair colour), down to the chin.
            chin = T + round((REF[1] + 10) * S)
            back = np.zeros(h.shape, bool)
            for y in range(0, min(chin, h.shape[0])):
                xs_ = np.where(h[y])[0]
                if len(xs_) > 1: back[y, xs_[0]:xs_[-1] + 1] = True
            back &= ~bg                    # only where the sheet shows the face, never over the background
            back = nd.binary_opening(back, iterations=max(1, round(S)))
            if inner.any():
                bcol = a[iy, ix] * 0.55
            else:
                bcol = a * 0.55
            bcol = np.asarray(Image.fromarray(bcol.astype(np.uint8)).filter(ImageFilter.GaussianBlur(3 * S)), float)
            balpha = np.asarray(Image.fromarray((back * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5 * S)), float)
            # fade out over the lower face, so it never ends in a hard line across the neck
            fy = np.clip((chin - np.arange(h.shape[0])) / (8 * S), 0, 1)[:, None]
            balpha = balpha * fy
            back_rgba = np.dstack([bcol, balpha]).astype(np.uint8)[y0:y1, x0:x1]
            # the card picture: the sheet's own bust, head and shoulders
            th = Image.fromarray(a.astype(np.uint8)).crop((0, T, cw, T + round(cw * 1.1))).resize((180, 198), Image.LANCZOS)
            box = [round(x0 / S - REF[0], 2), round(y0 / S - TOP - REF[1], 2), round((x1 - x0) / S, 2), round((y1 - y0) / S, 2)]
            styles.setdefault(st, []).append((rgb, (rgba, th, box, back_rgba)))
            print("cut", r, c, st, flush=True)
    # One picture strip per style for each layer (the colours stacked top to bottom), so the app loads a few
    # files instead of hundreds. The hair keeps the sheet's full resolution; "y" is each colour's row in the strip.
    named = {}
    for st, cells in styles.items():
        named[st] = []
        kept = name_colours(cells)
        cw_ = max(k[2][0].shape[1] for k in kept); ch_ = max(k[2][0].shape[0] for k in kept)
        hair_s = Image.new("RGBA", (cw_, ch_ * len(kept)), (0, 0, 0, 0))
        back_s = Image.new("RGBA", (cw_ // 2, ch_ // 2 * len(kept)), (0, 0, 0, 0))
        thumb_s = Image.new("RGB", (180, 198 * len(kept)), "white")
        for i, (cid, rgb, (rgba, th, box, back_rgba)) in enumerate(kept):
            hair_s.paste(Image.fromarray(rgba, "RGBA"), (0, i * ch_))
            b = Image.fromarray(back_rgba, "RGBA")
            back_s.paste(b.resize((b.width // 2, b.height // 2), Image.LANCZOS), (0, i * (ch_ // 2)))
            thumb_s.paste(th, (0, i * 198))
            named[st].append({"id": cid, "hex": "#%02x%02x%02x" % rgb, "box": box, "row": i, "size": [rgba.shape[1], rgba.shape[0]]})
        hair_s.save(os.path.join(OUT, f"{st}.webp"), quality=95, method=6)
        back_s.save(os.path.join(OUT, f"back-{st}.webp"), quality=80)
        thumb_s.save(os.path.join(OUT, f"thumbs-{st}.webp"), quality=90)
        named[st] = {"cell": [cw_, ch_], "colours": named[st]}
    styles = named

    # 3. where each body type's head is in its outfit pictures
    fitted = open(os.path.join(ROOT, "data", "fitted-looks.js")).read()
    bodies = {}
    for body, folder in [("slim", "w-slim"), ("lean", "w-lean"), ("regular", "w"), ("full", "w-full"), ("plus", "w-plus")]:
        p = os.path.join(ROOT, "looks", folder, "bare.webp")
        if not os.path.exists(p): continue
        m = np.asarray(Image.open(p).convert("RGB")).min(-1) < 235
        wid = m.sum(1); top = int(np.where(wid > 0)[0][0])
        ym = top + int(np.argmax(wid[top:top + 200])); xs = np.where(m[ym])[0]
        hw = int(wid[ym]); cx = (xs[0] + xs[-1]) / 2
        # the mannequin's own head (down to the neck), laid back over the hair behind it
        neck = ym + int(np.argmin(wid[ym:ym + 150]))
        hx0, hx1, hy0, hy1 = int(cx - hw * 0.62), int(cx + hw * 0.62), max(0, top - 4), neck + 30
        pic = Image.open(p).convert("RGB").crop((hx0, hy0, hx1, hy1))
        hm = Image.fromarray((nd.binary_fill_holes(m[hy0:hy1, hx0:hx1]) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
        hm = np.asarray(hm, float)
        fade = np.clip((hy1 - hy0 - np.arange(hy1 - hy0)) / 30.0, 0, 1)[:, None]   # fade out down the neck
        head = Image.fromarray(np.dstack([np.asarray(pic), hm * fade]).astype(np.uint8), "RGBA")
        head.save(os.path.join(OUT, f"head-{body}.webp"), quality=95)
        bodies[body] = {"cx": round(cx, 1), "cy": top + 106, "kx": round(6.0 * hw / 146, 3), "ky": round(5.2 * hw / 146, 3),
                        "head": [hx0, hy0, hx1 - hx0, hy1 - hy0]}
    names = COLOUR_NAMES
    data = {"base": "hair/w/", "bodies": bodies,
            "styles": [{"id": s, "name": NAMES[s], "cell": styles[s]["cell"],
                        "colours": [{"id": e["id"], "name": names[e["id"]], "hex": e["hex"], "box": e["box"], "row": e["row"], "size": e["size"]} for e in styles[s]["colours"]]}
                       for s in ORDER if s in styles]}
    with open(os.path.join(ROOT, "data", "hair.js"), "w") as f:
        f.write("// Hairstyles for the women's studio mannequins, cut from the hairstyle sheet by studio-tools/hair-build/build_hair.py.\n")
        f.write("// box: where the hair sits around the face centre, in sheet units; bodies: where each body type's head is.\n")
        f.write("window.HAIR = window.HAIR || {};\nwindow.HAIR.w = " + json.dumps(data, separators=(",", ":")) + ";\n")
    print("wrote data/hair.js:", sum(len(v["colours"]) for v in styles.values()), "hairstyles")

if __name__ == "__main__":
    main()
