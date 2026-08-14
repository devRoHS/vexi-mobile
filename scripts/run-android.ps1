# Android dev build helper for Windows
$ErrorActionPreference = "Stop"

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:GRADLE_USER_HOME = "$env:USERPROFILE\.gradle"
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"

$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"

Set-Location (Join-Path $PSScriptRoot "..")

Write-Host "JAVA_HOME: $env:JAVA_HOME"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"
Write-Host "GRADLE_USER_HOME: $env:GRADLE_USER_HOME"
Write-Host ""
Write-Host "Connected devices:"
$deviceLines = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() -ne "" }
$deviceLines | ForEach-Object { Write-Host $_ }
Write-Host ""

$usbDevice = $deviceLines | Where-Object { $_ -match "`tdevice$" } | Select-Object -First 1
if ($usbDevice) {
  Write-Host "USB device detected — using localhost + adb reverse for Metro." -ForegroundColor Cyan
  & $adb reverse --remove-all 2>$null | Out-Null
  foreach ($port in @(8081, 8082, 8083)) {
    & $adb reverse "tcp:$port" "tcp:$port" 2>$null | Out-Null
  }
  # expo run:android 기본 LAN IP 대신 USB reverse(127.0.0.1)로 Dev Client 연결
  $env:REACT_NATIVE_PACKAGER_HOSTNAME = "127.0.0.1"
  Write-Host "REACT_NATIVE_PACKAGER_HOSTNAME=127.0.0.1"
  Write-Host ""
} else {
  Write-Host "No USB device — Metro will use LAN IP (Wi-Fi dev)." -ForegroundColor Yellow
  Write-Host ""
}

npm run android
