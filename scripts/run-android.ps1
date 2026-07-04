# Android dev build helper for Windows
$ErrorActionPreference = "Stop"

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:GRADLE_USER_HOME = "$env:USERPROFILE\.gradle"
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"

Set-Location (Join-Path $PSScriptRoot "..")

Write-Host "JAVA_HOME: $env:JAVA_HOME"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"
Write-Host "GRADLE_USER_HOME: $env:GRADLE_USER_HOME"
Write-Host ""
Write-Host "Connected devices:"
& "$env:ANDROID_HOME\platform-tools\adb.exe" devices
Write-Host ""

npm run android
