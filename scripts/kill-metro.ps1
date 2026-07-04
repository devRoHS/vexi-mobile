# Metro/Expo가 쓰는 포트(8081-8083) 점유 프로세스 종료
$ErrorActionPreference = "Continue"

$ports = @(8081, 8082, 8083)
$killed = @()

foreach ($port in $ports) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($conn in $conns) {
    $ownerPid = $conn.OwningProcess
    if ($ownerPid -and $ownerPid -notin $killed) {
      $proc = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue
      if ($proc) {
        Write-Host "Stopping PID $ownerPid ($($proc.ProcessName)) on port $port"
        Stop-Process -Id $ownerPid -Force -ErrorAction SilentlyContinue
        $killed += $ownerPid
      }
    }
  }
}

if ($killed.Count -eq 0) {
  Write-Host "No listener found on ports 8081-8083."
} else {
  Write-Host "Done. Ports cleared."
}

Start-Sleep -Milliseconds 500

Write-Host ""
Write-Host "Next:"
Write-Host "  npm run start:win    (Metro in new window)"
Write-Host "  npm run launch       (after Metro is ready)"
