# Standalone release APK: JS 번들 포함, Metro/PC 서버 없이 폰에서 실행
$ErrorActionPreference = "Stop"

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:GRADLE_USER_HOME = "$env:USERPROFILE\.gradle"
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"

$trustStore = Join-Path $env:USERPROFILE ".vexi\java-cacerts"
if (Test-Path $trustStore) {
  $env:JAVA_TOOL_OPTIONS = "-Djavax.net.ssl.trustStore=$trustStore -Djavax.net.ssl.trustStorePassword=changeit"
}

$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

Write-Host "Building standalone release APK..."
Write-Host "JAVA_HOME: $env:JAVA_HOME"
Write-Host "ANDROID_HOME: $env:ANDROID_HOME"
Write-Host "GRADLE_USER_HOME: $env:GRADLE_USER_HOME"
if (Test-Path $trustStore) {
  Write-Host "JAVA truststore: $trustStore"
} else {
  Write-Host "JAVA truststore: (default) — run npm run java:truststore if HTTPS/PKIX fails"
}
Write-Host ""

function Test-MavenHttps {
  try {
    Invoke-WebRequest -Uri "https://repo.maven.apache.org/maven2/" -UseBasicParsing -TimeoutSec 10 | Out-Null
    return $true
  } catch {
    return $false
  }
}

if (-not (Test-MavenHttps)) {
  Write-Host "[WARN] HTTPS to Maven Central failed from this PC." -ForegroundColor Yellow
  Write-Host "  Gradle must download libraries (e.g. commons-io) on first release build."
  Write-Host "  Fix: mobile hotspot / home Wi-Fi, or install your company root CA in Windows."
  Write-Host "  Then run: npm run java:truststore && npm run android:release"
  Write-Host ""
}

$gradleDists = Join-Path $env:GRADLE_USER_HOME "wrapper\dists\gradle-9.3.1-bin"
if (-not (Test-Path $gradleDists)) {
  Write-Host "[FAIL] Gradle 9.3.1 is not cached at $gradleDists" -ForegroundColor Red
  Write-Host "Run npm run android once (or open the project in Android Studio) first."
  exit 1
}

if (-not (Test-Path "$root\android")) {
  Write-Host "Running expo prebuild (android)..."
  npx expo prebuild --platform android --clean
}

Set-Location "$root\android"
.\gradlew.bat assembleRelease
$gradleExit = $LASTEXITCODE
Set-Location $root

if ($gradleExit -ne 0) {
  Write-Host ""
  Write-Host "[FAIL] Gradle build failed (exit $gradleExit)." -ForegroundColor Red
  Write-Host ""
  Write-Host "Common cause on corporate networks: SSL/PKIX certificate error when"
  Write-Host "downloading Maven dependencies (e.g. commons-io)."
  Write-Host ""
  Write-Host "Try:"
  Write-Host "  1. npm run java:truststore    # sync Windows certs into Java"
  Write-Host "  2. npm run android:release    # retry"
  Write-Host "  3. Or use mobile hotspot / home Wi-Fi for the first build"
  exit $gradleExit
}

$apk = Join-Path $root "android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apk)) {
  Write-Host "[FAIL] APK not found at $apk" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "Release APK ready:" -ForegroundColor Green
Write-Host "  $apk"
Write-Host ""
Write-Host "Install on connected phone:"
Write-Host "  adb install -r `"$apk`""
Write-Host ""
Write-Host "Standalone use:"
Write-Host "  1. Open Vexi on phone (no Metro, no USB after install)"
Write-Host "  2. Connection > Simulator mode > Connect"
