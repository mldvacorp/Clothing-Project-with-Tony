# Mannequins built from scratch

The slim, lean, full and plus mannequins are rendered from a 3D human body, not stretched from a photo.
The body is the open MakeHuman base mesh (CC0) with its weight and muscle shapes, so a heavy body gets a
belly, love handles, a fuller chest, neck, arms and thighs.

    git clone --depth 1 https://github.com/makehumancommunity/makehuman.git
    MAKEHUMAN_DATA=makehuman/makehuman/data python render.py female-plus male-plus

`body.py` builds the shape, `render.py` poses the arms, gives it a featureless mannequin head and renders
a 1074x2000 picture. Body types and their weights are in `BODIES` in `render.py`. Needs numpy, scipy, Pillow.
