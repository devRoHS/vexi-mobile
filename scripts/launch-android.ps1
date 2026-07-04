# Daily launch: open installed VEXI app on phone (Metro must be running in another terminal)
$ErrorActionPreference = "Stop"

$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"

if (-not (Test-Path $adb)) {
  Write-Error "adb not found. Install Android Studio SDK first."
}

function Get-MetroPort {
  foreach ($port in @(8081, 8082, 8083)) {
    $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($conn) { return $port }
  }
  return $null
}

function Test-MetroReady([int]$Port) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/status" -UseBasicParsing -TimeoutSec 5
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

function Get-StalePortOwner([int]$Port) {
  $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) { return $conn.OwningProcess }
  return $null
}

$port = Get-MetroPort

Write-Host "Connected devices:"
$deviceLines = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() -ne "" }
$deviceLines | ForEach-Object { Write-Host $_ }

$unauthorized = $deviceLines | Where-Object { $_ -match "unauthorized" }
$offline = $deviceLines | Where-Object { $_ -match "offline" }
$ready = $deviceLines | Where-Object { $_ -match "`tdevice$" }

if ($unauthorized) {
  Write-Host ""
  Write-Host "USB debugging approval required (unauthorized):" -ForegroundColor Yellow
  Write-Host "  1. Unlock phone screen"
  Write-Host "  2. Tap Allow on USB debugging prompt"
  Write-Host "  3. If no prompt: Developer options > Revoke USB debugging, replug cable"
  exit 1
}

if ($offline) {
  Write-Host ""
  Write-Host "Device is offline. Replug the USB cable." -ForegroundColor Yellow
  exit 1
}

if (-not $ready) {
  Write-Host ""
  Write-Host "No device connected." -ForegroundColor Yellow
  Write-Host "  - USB cable + Developer options > USB debugging ON"
  Write-Host "  - Samsung: set USB mode to File transfer or USB tethering"
  exit 1
}

if (-not $port) {
  Write-Host ""
  Write-Host "[FAIL] Metro is not running (ports 8081-8083)." -ForegroundColor Red
  Write-Host "  1. Open another terminal"
  Write-Host "  2. Run: npm start"
  Write-Host "  3. Wait until Metro is ready, then run: npm run launch"
  exit 1
}

if (-not (Test-MetroReady $port)) {
  $stalePid = Get-StalePortOwner $port
  Write-Host ""
  Write-Host "[FAIL] Port $port is in use but Metro is not responding." -ForegroundColor Red
  if ($stalePid) {
    Write-Host "  Stale process: PID $stalePid (likely old node.exe)"
  }
  Write-Host ""
  Write-Host "Fix:"
  Write-Host "  1. npm run metro:kill"
  Write-Host "  2. npm run start:win   (Metro must answer on 127.0.0.1:8081)"
  Write-Host "  3. npm run launch"
  exit 1
}

Write-Host ""
Write-Host "Metro port: $port (ready)"
Write-Host ""

& $adb reverse --remove-all 2>$null | Out-Null
& $adb reverse "tcp:$port" "tcp:$port"
Start-Sleep -Milliseconds 300

$encodedUrl = [uri]::EscapeDataString("http://127.0.0.1:$port")
$url = "exp+vexi-mobile://expo-development-client/?url=$encodedUrl"
& $adb shell am start -a android.intent.action.VIEW -d $url

Write-Host ""
Write-Host "VEXI launched on http://127.0.0.1:$port via USB reverse."
Write-Host "Tip: keep npm start running in terminal 1."
