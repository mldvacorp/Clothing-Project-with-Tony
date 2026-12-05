# Paint realistic hairstyles onto the mannequins' heads on this PC's GPU (Stable Diffusion XL inpainting).
# From the repository root:   powershell -ExecutionPolicy Bypass -File studio-tools\local-tryon\make-hair.ps1
# Needs run.ps1 and make-garments.ps1 to have been run once (they set up Python and the image model).
# Extra options are passed on, e.g.  make-hair.ps1 --only-dept w --only-colour brown  for a quick test.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
Set-Location $root
git pull
$py = Join-Path $root 'fashn-vton-1.5\.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Host "Run studio-tools\local-tryon\run.ps1 first: it sets up Python for this project." -ForegroundColor Red; exit 1 }

& $py (Join-Path $root 'studio-tools\local-tryon\generate_hair.py') @args
if ($LASTEXITCODE -ne 0) { Write-Host "Generation failed. Copy the error above and send it to Claude." -ForegroundColor Red; exit 1 }

Write-Host "`nDone. The pictures are in studio-tools\hair-fitted." -ForegroundColor Green
git add studio-tools/hair-fitted
git commit -m "Hairstyles painted onto the mannequins locally with Stable Diffusion XL"
git push
