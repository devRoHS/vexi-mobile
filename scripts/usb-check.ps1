# USB / adb 연결 상태 빠른 점검
$ErrorActionPreference = "Continue"

$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"

if (-not (Test-Path $adb)) {
  Write-Host "[FAIL] adb 없음. Android Studio SDK 설치 필요." -ForegroundColor Red
  exit 1
}

& $adb kill-server 2>$null | Out-Null
Start-Sleep -Milliseconds 800
& $adb start-server | Out-Null

Write-Host "=== adb devices ===" -ForegroundColor Cyan
$lines = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() -ne "" }
if (-not $lines) {
  Write-Host "(없음)" -ForegroundColor Yellow
} else {
  $lines | ForEach-Object { Write-Host $_ }
}

$unauthorized = $lines | Where-Object { $_ -match "unauthorized" }
$offline = $lines | Where-Object { $_ -match "offline" }
$ready = $lines | Where-Object { $_ -match "`tdevice$" }

Write-Host ""
Write-Host "=== Metro 포트 ===" -ForegroundColor Cyan
$metroPort = $null
foreach ($port in @(8081, 8082, 8083)) {
  $listen = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($listen) {
    Write-Host "  $port LISTEN (PID $($listen.OwningProcess))" -ForegroundColor Green
    if (-not $metroPort) { $metroPort = $port }
  } else {
    Write-Host "  $port (없음)"
  }
}

if ($ready) {
  Write-Host ""
  Write-Host "=== adb reverse ===" -ForegroundColor Cyan
  if ($metroPort) {
    & $adb reverse "tcp:$metroPort" "tcp:$metroPort" | Out-Null
  }
  & $adb reverse --list
}

Write-Host ""
if ($unauthorized) {
  Write-Host "[조치] 폰에서 USB 디버깅 허용 팝업 → 허용" -ForegroundColor Yellow
  Write-Host "       없으면: 설정 > 개발자 옵션 > USB 디버깅 권한 취소 → 케이블 재연결"
  exit 1
}
if ($offline) {
  Write-Host "[조치] USB 케이블 뺐다 다시 꽂기, USB 모드를 파일 전송으로 변경" -ForegroundColor Yellow
  exit 1
}
if (-not $ready) {
  Write-Host "[조치] USB 케이블 + 개발자 옵션 > USB 디버깅 ON" -ForegroundColor Yellow
  Write-Host "       Samsung: 알림창 USB → 파일 전송 / USB 테더링"
  exit 1
}
if (-not $metroPort) {
  Write-Host "[조치] 다른 터미널에서 npm start 실행 후 npm run launch" -ForegroundColor Yellow
  exit 1
}

Write-Host "[OK] USB 연결 정상. npm run launch 로 앱 실행하세요." -ForegroundColor Green
