# USB 개발: Metro 새 창 실행 + 준비될 때까지 대기 + 앱 launch
$ErrorActionPreference = "Stop"

$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

function Test-MetroReady([int]$Port) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/status" -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Get-MetroPort {
  foreach ($port in @(8081, 8082, 8083)) {
    if (Test-MetroReady $port) { return $port }
  }
  return $null
}

$port = Get-MetroPort

if (-not $port) {
  Write-Host "Clearing stale Metro ports..."
  & "$PSScriptRoot\kill-metro.ps1"
  Start-Sleep -Milliseconds 800
  Write-Host "Starting Metro in a new window..."
  & "$PSScriptRoot\start-metro.ps1"
  Write-Host "Waiting for Metro..."
  $deadline = (Get-Date).AddSeconds(90)
  do {
    Start-Sleep -Seconds 2
    $port = Get-MetroPort
  } while (-not $port -and (Get-Date) -lt $deadline)

  if (-not $port) {
    Write-Host "[FAIL] Metro did not start within 90 seconds." -ForegroundColor Red
    exit 1
  }
  Write-Host "Metro ready on port $port."
}

& "$PSScriptRoot\launch-android.ps1"
