# Paint the wardrobe's shoes onto every mannequin's feet on this PC's GPU (Stable Diffusion XL inpainting).
# From the repository root:   powershell -ExecutionPolicy Bypass -File studio-tools\local-tryon\make-shoes.ps1
# Needs run.ps1 and make-garments.ps1 to have been run once (they set up Python and the image model).
# Extra options are passed on, e.g.  make-shoes.ps1 --only-body w-regular  to test one body first.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
Set-Location $root
git pull
$py = Join-Path $root 'fashn-vton-1.5\.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Host "Run studio-tools\local-tryon\run.ps1 first: it sets up Python for this project." -ForegroundColor Red; exit 1 }

& $py (Join-Path $root 'studio-tools\local-tryon\generate_shoes.py') @args
if ($LASTEXITCODE -ne 0) { Write-Host "Generation failed. Copy the error above and send it to Claude." -ForegroundColor Red; exit 1 }

Write-Host "`nDone. The pictures are in studio-tools\shoes-fitted." -ForegroundColor Green
git add studio-tools/shoes-fitted
git commit -m "Shoes painted onto the mannequins' feet locally with Stable Diffusion XL"
git push
