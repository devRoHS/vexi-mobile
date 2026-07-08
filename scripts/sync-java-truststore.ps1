# Sync Windows trusted root certificates into a user-local Java truststore.
# Fixes Gradle PKIX errors on networks that use SSL inspection (corporate proxy).
$ErrorActionPreference = "Stop"

$javaHome = "C:\Program Files\Android\Android Studio\jbr"
$keytool = Join-Path $javaHome "bin\keytool.exe"
$sourceCacerts = Join-Path $javaHome "lib\security\cacerts"
$vexiDir = Join-Path $env:USERPROFILE ".vexi"
$targetCacerts = Join-Path $vexiDir "java-cacerts"

if (-not (Test-Path $keytool)) {
  Write-Error "keytool not found at $keytool. Install Android Studio first."
}

New-Item -ItemType Directory -Force -Path $vexiDir | Out-Null
Copy-Item -Force $sourceCacerts $targetCacerts

$imported = 0
$skipped = 0

function Import-RootCert {
  param($cert)
  $alias = "win-root-$($cert.Thumbprint)"
  $tempFile = [System.IO.Path]::ChangeExtension([System.IO.Path]::GetTempFileName(), ".cer")
  try {
    Export-Certificate -Cert $cert -FilePath $tempFile -Force | Out-Null
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    cmd /c "`"$keytool`" -importcert -noprompt -alias `"$alias`" -file `"$tempFile`" -keystore `"$targetCacerts`" -storepass changeit >nul 2>&1"
    $ErrorActionPreference = $prevEap
    if ($LASTEXITCODE -eq 0) {
      $script:imported++
    } else {
      $script:skipped++
    }
  } finally {
    Remove-Item $tempFile -Force -ErrorAction SilentlyContinue
  }
}

Write-Host "Building Java truststore from Windows root certificates..."
Write-Host "Target: $targetCacerts"
Write-Host ""

foreach ($store in @("Cert:\LocalMachine\Root", "Cert:\CurrentUser\Root")) {
  if (-not (Test-Path $store)) { continue }
  Get-ChildItem -Path $store | ForEach-Object { Import-RootCert $_ }
}

Write-Host "Imported: $imported, skipped (already present): $skipped"
Write-Host ""
Write-Host "Truststore ready. Re-run: npm run android:release"
