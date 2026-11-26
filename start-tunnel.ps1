Set-Location $PSScriptRoot
$cloudflared = Join-Path $PSScriptRoot ".tools\cloudflared.exe"
if (-not (Test-Path $cloudflared)) {
  Write-Host "Downloading cloudflared.exe..." -ForegroundColor Yellow
  New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot ".tools") | Out-Null
  curl.exe -fsSL -o $cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
}

Write-Host "Starting AEGIS server and public HTTPS phone tunnel..." -ForegroundColor Cyan
$serverProc = Start-Process -FilePath "node" -ArgumentList ".\server.js" -PassThru -NoNewWindow
try {
  & $cloudflared tunnel --url "http://localhost:5500"
} finally {
  if ($serverProc -and -not $serverProc.HasExited) {
    Stop-Process -Id $serverProc.Id -Force
  }
}
