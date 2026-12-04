# One-step setup and run for Windows with an Nvidia GPU. From the repository root:
#     powershell -ExecutionPolicy Bypass -File studio-tools\local-tryon\run.ps1
# Installs FASHN's open try-on model (Apache-2.0) next to the repo, downloads its weights (about 2 GB),
# generates the fitted outfit pictures into looks\, and offers to upload them. NOT YET RUN on a real PC.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
Set-Location $root
git pull

foreach ($tool in 'git', 'python') {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Write-Host "Missing: $tool. Install it, reopen PowerShell, and run this again." -ForegroundColor Red; exit 1 }
}
if (-not (Get-Command nvidia-smi -ErrorAction SilentlyContinue)) { Write-Host "nvidia-smi not found: install the current Nvidia driver first." -ForegroundColor Red; exit 1 }
python -c "import sys; sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,12) else 1)"
if ($LASTEXITCODE -ne 0) { Write-Host "Python 3.10, 3.11 or 3.12 is needed (found: $(python --version))." -ForegroundColor Red; exit 1 }

$model = Join-Path $root 'fashn-vton-1.5'
if (-not (Test-Path $model)) { git clone --depth 1 https://github.com/fashn-AI/fashn-vton-1.5.git $model }
$py = Join-Path $model '.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { python -m venv (Join-Path $model '.venv') }

Write-Host "Installing PyTorch with GPU support and the model (first run takes several minutes)..."
& $py -m pip install --upgrade pip
& $py -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
& $py -m pip install -e $model
& $py -c "import torch; assert torch.cuda.is_available(), 'PyTorch cannot see the GPU'; print('GPU:', torch.cuda.get_device_name(0))"
if ($LASTEXITCODE -ne 0) { exit 1 }

$weights = Join-Path $model 'weights'
if (-not (Test-Path (Join-Path $weights 'model.safetensors'))) { & $py (Join-Path $model 'scripts\download_weights.py') --weights-dir $weights }

& $py (Join-Path $root 'studio-tools\local-tryon\generate_looks.py') --weights-dir $weights
if ($LASTEXITCODE -ne 0) { Write-Host "Generation failed. Copy the error above and send it to Claude." -ForegroundColor Red; exit 1 }

Write-Host "`nDone. The pictures are in the looks folder." -ForegroundColor Green
if ((Read-Host "Upload them to GitHub so the app can use them? (y/n)") -eq 'y') {
  git add looks
  git commit -m "Fitted outfit pictures generated locally with FASHN VTON v1.5"
  git push
}
