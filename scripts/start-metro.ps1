# Metro를 새 PowerShell 창에서 실행 — 현재 터미널은 계속 입력 가능
$ErrorActionPreference = "Stop"

$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

# stale Metro 포트 정리 후 새 창에서 시작
& "$PSScriptRoot\kill-metro.ps1"
Start-Sleep -Milliseconds 800

function Test-MetroReady([int]$Port = 8081) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/status" -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

foreach ($port in @(8081, 8082, 8083)) {
  if (Test-MetroReady $port) {
    Write-Host "Metro already running on port $port."
    Write-Host "Run: npm run launch"
    exit 0
  }
}

$metroCmd = "Set-Location '$root'; Write-Host '=== VEXI Metro (이 창은 닫지 마세요) ===' -ForegroundColor Cyan; npx expo start --dev-client"

Start-Process powershell -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $metroCmd)

Write-Host "Metro is starting in a NEW window."
Write-Host "Wait until QR code appears, then run in THIS terminal:"
Write-Host "  npm run launch" -ForegroundColor Green
