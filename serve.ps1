# LabZero local server (no Node.js required): game files + player accounts.
#   serve.ps1          only this computer can connect
#   serve.ps1 -Lan     phones on the same Wi-Fi can connect too
param([int]$Port = 5173, [switch]$Lan, [string]$DataDir = '')

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $DataDir) { $DataDir = Join-Path $root 'server-data' }

try {
  Add-Type -Path (Join-Path $root 'server\LabServer.cs') -ReferencedAssemblies 'System', 'System.Core', 'System.Web.Extensions' -ErrorAction Stop
  $server = New-Object LabZero.Server($root, $DataDir)
  $server.Start($Port, [bool]$Lan)
} catch {
  Write-Host "LabZero could not start: $($_.Exception.Message)"
  Write-Host "If port $Port is in use, the game is probably already running in another window."
  exit 1
}

Write-Host "LabZero is running at http://localhost:$Port/  (Ctrl+C to stop)"
if ($Lan) {
  $ips = @(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | ForEach-Object { $_.IPv4Address.IPAddress })
  Write-Host ''
  foreach ($ip in $ips) { Write-Host "  On your phone (same Wi-Fi), open:  http://${ip}:$Port/" }
  Write-Host ''
  Write-Host 'If Windows asks about the firewall, allow it, or the phone cannot connect.'
  Write-Host 'Passwords are not encrypted on the way over Wi-Fi: only use this on a network you trust,'
  Write-Host 'and do not reuse a password from somewhere else.'
}
while ($true) { Start-Sleep -Seconds 1 }
