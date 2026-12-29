$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Config = Join-Path $PSScriptRoot 'print-agent-config.json'
$Agent = Join-Path $PSScriptRoot 'agent.js'
$Node = (Get-Command node.exe -ErrorAction Stop).Source
if (-not (Test-Path -LiteralPath $Config)) { throw 'Save the downloaded print-agent-config.json beside agent.js first.' }
$Action = New-ScheduledTaskAction -Execute $Node -Argument ('"{0}" "{1}"' -f $Agent, $Config) -WorkingDirectory $Root
$Trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName 'Growth Ai Print Agent' -Action $Action -Trigger $Trigger -Principal $Principal -Description 'Sends approved Growth Ai print jobs to this shop computer printer.' -Force | Out-Null
Start-ScheduledTask -TaskName 'Growth Ai Print Agent'
Write-Host 'Growth Ai Print Agent installed and started. It will run when this Windows account signs in.'
