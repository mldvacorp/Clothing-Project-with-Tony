# Sharpen the fitted pictures on this PC's GPU. From anywhere:
#   powershell -ExecutionPolicy Bypass -File C:\Users\<you>\Clothing-Project-with-Tony\studio-tools\local-tryon\upscale.ps1
# Needs run.ps1 to have been run once. NOT YET RUN on a real PC.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
Set-Location $root
git pull
$py = Join-Path $root 'fashn-vton-1.5\.venv\Scripts\python.exe'
if (-not (Test-Path $py)) { Write-Host "Run studio-tools\local-tryon\run.ps1 first." -ForegroundColor Red; exit 1 }
& $py -m pip install spandrel
& $py (Join-Path $root 'studio-tools\local-tryon\upscale_looks.py')
if ($LASTEXITCODE -ne 0) { Write-Host "Sharpening failed. Copy the error above and send it to Claude." -ForegroundColor Red; exit 1 }
git add looks
git commit -m "Sharpen the locally generated fitted pictures (Real-ESRGAN)"
git push
Write-Host "`nDone and uploaded." -ForegroundColor Green
