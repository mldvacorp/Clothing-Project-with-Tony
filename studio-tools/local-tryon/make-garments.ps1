# Generate the trend garments on this PC's GPU (Stable Diffusion XL, about 7 GB download the first time).
# From the repository root:   powershell -ExecutionPolicy Bypass -File studio-tools\local-tryon\make-garments.ps1
# Needs run.ps1 to have been run once (it creates the Python environment). NOT YET RUN on a real PC.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
Set-Location $root
git pull
$py = Join-Path $root 'fashn-vton-1.5\.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Host "Run studio-tools\local-tryon\run.ps1 first: it sets up Python for this project." -ForegroundColor Red; exit 1 }

Write-Host "Installing the image generator and background remover..."
& $py -m pip install diffusers transformers accelerate
& $py -m pip install rembg --no-deps
& $py -m pip install pooch pymatting scikit-image jsonschema scipy

# Extra options are passed on, e.g.  make-garments.ps1 --set accessories  for the shoes and hats.
& $py (Join-Path $root 'studio-tools\local-tryon\generate_garments.py') @args
if ($LASTEXITCODE -ne 0) { Write-Host "Generation failed. Copy the error above and send it to Claude." -ForegroundColor Red; exit 1 }

Write-Host "`nDone. The garment pictures are in studio-tools\garments-new." -ForegroundColor Green
if ((Read-Host "Upload them to GitHub so Claude can review them? (y/n)") -eq 'y') {
  git add studio-tools/garments-new
  git commit -m "Product pictures generated locally with Stable Diffusion XL"
  git push
}
