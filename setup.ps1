# NBA Stat Analyzer - one-time setup. Run in PowerShell from this folder:  .\setup.ps1
$RepoRoot = $PSScriptRoot

function Invoke-Step([string]$Folder, [scriptblock]$Command) {
    Push-Location (Join-Path $RepoRoot $Folder)
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { throw "Setup step failed in $Folder (exit code $LASTEXITCODE)." }
    } finally {
        Pop-Location
    }
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "Node.js 24 is required: https://nodejs.org (LTS installer)."
}
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    throw "uv is required: https://docs.astral.sh/uv/getting-started/installation/"
}

Write-Host "Installing the app (app/) ..."
Invoke-Step "app" { npm ci }
Invoke-Step "app" { npm run build }

Write-Host "Installing the data pipeline (pipeline/) ..."
$env:VIRTUAL_ENV = $null
Invoke-Step "pipeline" { uv sync --locked }

if (Test-Path (Join-Path $RepoRoot "data\nba.db")) {
    Write-Host "Setup complete. Double-click start-app.bat, then open http://localhost:8000."
} else {
    Write-Host "Setup complete. Next: double-click refresh-data.bat to download NBA data (first run takes a while), then start-app.bat."
}
