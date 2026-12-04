#!/usr/bin/env python3
"""Sharpen the small fitted pictures on your own GPU with an AI upscaler (Real-ESRGAN x4, BSD-3 licence).

The open try-on model only produces 463 x 864 pictures, which look soft when the app enlarges them. This
enlarges each small picture in looks/ four times with Real-ESRGAN, then scales it to 1728 pixels tall.
Pictures already wider than 600 pixels are left alone. NOT YET RUN: written without a GPU to test on.
"""
import os, urllib.request
import numpy as np
import torch
from PIL import Image
from spandrel import ImageModelDescriptor, ModelLoader

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
WEIGHTS = os.path.join(ROOT, "fashn-vton-1.5", "weights", "RealESRGAN_x4plus.pth")
URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth"
TARGET_H = 1728


def main():
    if not os.path.exists(WEIGHTS):
        print("Downloading the upscaler (about 64 MB)...")
        os.makedirs(os.path.dirname(WEIGHTS), exist_ok=True)
        urllib.request.urlretrieve(URL, WEIGHTS)
    model = ModelLoader().load_from_file(WEIGHTS)
    assert isinstance(model, ImageModelDescriptor)
    model.cuda().eval()

    done = 0
    for dept in sorted(os.listdir(os.path.join(ROOT, "looks"))):
        folder = os.path.join(ROOT, "looks", dept)
        for name in sorted(os.listdir(folder)):
            path = os.path.join(folder, name)
            if not name.endswith(".webp"):
                continue
            im = Image.open(path).convert("RGB")
            if im.width > 600:
                continue
            x = torch.from_numpy(np.asarray(im)).float().div(255).permute(2, 0, 1).unsqueeze(0).cuda()
            with torch.no_grad():
                y = model(x).clamp(0, 1)
            big = Image.fromarray((y[0].permute(1, 2, 0).cpu().numpy() * 255).round().astype("uint8"))
            w = round(big.width * TARGET_H / big.height)
            big.resize((w, TARGET_H), Image.LANCZOS).save(path, "WEBP", quality=92)
            done += 1
            print("sharpened", dept, name, f"{im.width}x{im.height} -> {w}x{TARGET_H}", flush=True)
    print(f"{done} pictures sharpened")


if __name__ == "__main__":
    main()
