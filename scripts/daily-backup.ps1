#requires -Version 7.4
[CmdletBinding(SupportsShouldProcess)]
param(
 [Parameter(Mandatory)][string]$Config,
 [switch]$Register,
 [ValidatePattern('^([01][0-9]|2[0-3]):[0-5][0-9]$')][string]$At='18:00'
)
$ErrorActionPreference='Stop'
$Config=(Resolve-Path -LiteralPath $Config).Path
$cfg=Get-Content -Raw -LiteralPath $Config | ConvertFrom-Json
if($cfg.project -notmatch '^[a-z0-9][a-z0-9_-]+$' -or $cfg.recipient -notmatch '^age1[a-z0-9]+$'){throw 'Configuracao invalida'}
$socket=$cfg.connection -ceq 'container-socket'
$root=if($cfg.projectRoot){(Resolve-Path -LiteralPath $cfg.projectRoot).Path}else{Split-Path $PSScriptRoot -Parent}
$paths=@($cfg.directory,$cfg.reportDirectory)
if(!$socket){$paths+=$cfg.credential}
foreach($path in $paths){
 if(![IO.Path]::IsPathFullyQualified($path)){throw 'Caminhos absolutos obrigatorios'}
}
if($Register){
 if($PSCmdlet.ShouldProcess($cfg.project,'Registrar tarefa diaria no perfil atual')){
  $action=New-ScheduledTaskAction -Execute (Get-Process -Id $PID).Path -Argument ('-NoProfile -NonInteractive -File "'+$PSCommandPath+'" -Config "'+$Config+'"')
  $trigger=New-ScheduledTaskTrigger -Daily -At $At
  $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
  $principal=New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName "DeskHub-Backup-$($cfg.project)" -Action $action -Trigger $trigger -Principal $principal -Settings $settings
 }
 return
}
if(!$PSCmdlet.ShouldProcess($cfg.project,'Backup cifrado')){return}
$previous=$env:BACKUP_DB_PASSWORD
$failed=$true
Push-Location $root
try{
 $project=docker compose config --format json | ConvertFrom-Json
 if($LASTEXITCODE -or $project.name -cne $cfg.project){throw 'Projeto incorreto'}
 if(!$socket){
 $secret=Get-Content -LiteralPath $cfg.credential -Raw | ConvertTo-SecureString
 $env:BACKUP_DB_PASSWORD=[pscredential]::new('deskhub_backup',$secret).GetNetworkCredential().Password
 }
 & "$PSScriptRoot/protected-backup.ps1" -ContainerSocket:$socket -ProjectRoot $root -Directory $cfg.directory -Recipient $cfg.recipient -EnvironmentName $cfg.project | Out-Null
 $failed=$false
}finally{
 $env:BACKUP_DB_PASSWORD=$previous
 Pop-Location
 if(Test-Path -LiteralPath $cfg.reportDirectory){ & "$PSScriptRoot/operations-report.ps1" -Directory $cfg.directory -EnvironmentName $cfg.project -ReportDirectory $cfg.reportDirectory -BackupFailed:$failed -LegacyReport:($cfg.legacyReport -eq $true) -Address $cfg.address -RootCertificate $cfg.rootCertificate }
}
