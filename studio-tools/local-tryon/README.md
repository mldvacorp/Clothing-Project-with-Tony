# Fitted pictures on your own GPU

Generates the app's fitted outfit pictures (`looks/`) with **FASHN VTON v1.5**, the open model FASHN
published under Apache-2.0, instead of the paid FASHN API. Nothing here has been run yet: it follows
the model's README (github.com/fashn-AI/fashn-vton-1.5).

## What you need
- A PC with an **Nvidia graphics card** (RTX 30-series or newer recommended; the model is about 2 GB).
- Python 3.10, 3.11 or 3.12, Git, and current Nvidia drivers.

## Quickest: one command (Windows)
From the repository root, in PowerShell:
```
powershell -ExecutionPolicy Bypass -File studio-tools\local-tryon\run.ps1
```
It checks Git, Python and the Nvidia driver, installs everything, generates the pictures and offers to upload them.

## Manual setup, from the repository root
```
git clone https://github.com/fashn-AI/fashn-vton-1.5.git
cd fashn-vton-1.5
python -m venv .venv
.venv\Scripts\activate          (Windows)    or    source .venv/bin/activate   (Mac/Linux)
pip install -e .
python scripts/download_weights.py --weights-dir ./weights
cd ..
```
If `pip install` gives a CPU-only PyTorch, install the CUDA build first from pytorch.org's selector.

## Generate
```
python studio-tools/local-tryon/generate_looks.py --weights-dir fashn-vton-1.5/weights
```
It writes `looks/w/*.webp` and `looks/m/*.webp` and prints each picture size. If the size differs
from the `w` / `h` in `data/fitted-looks.js`, update those two numbers.

## Adding a garment
1. Put its cut-out (transparent PNG, front view) in `studio-tools/garments/`.
2. Add it to `TOPS`, `BOTTOMS` or `ONE_PIECES` in `generate_looks.py`, and to the department lists.
3. Add the product to `data/studio-products.js`, run the script, and add the new keys to `data/fitted-looks.js`.

## Known limits (same as the paid API in our tests)
- One upper piece at a time: a jacket replaces the top under it.
- Long coats work on the bare mannequin, not over trousers.
- This is model version 1.5; the paid API we used is 1.6, so quality may be somewhat lower.
