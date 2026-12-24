#requires -Version 7.4
[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][string]$Config,
 [ValidatePattern('^([01][0-9]|2[0-3]):[0-5][0-9]$')][string]$At='18:15')
$ErrorActionPreference='Stop'
$cfg=Get-Content -LiteralPath $Config -Raw | ConvertFrom-Json
foreach($folder in $cfg.directory,$cfg.reportDirectory){
 if(!(Test-Path -LiteralPath $folder -PathType Container)){throw 'Confira as pastas de backup e relatório'}
}
if((Resolve-Path -LiteralPath $cfg.directory).Path -eq (Resolve-Path -LiteralPath $cfg.reportDirectory).Path){throw 'Separe as pastas'}
if($cfg.connection -cne 'container-socket' -and !(Test-Path -LiteralPath $cfg.credential -PathType Leaf)){throw 'Credencial protegida ausente'}
if($cfg.address -and !(Test-Path -LiteralPath $cfg.rootCertificate -PathType Leaf)){throw 'Raiz TLS ausente'}
if($PSCmdlet.ShouldProcess($cfg.project,'Registrar backup protegido sem substituir tarefas existentes')){
 & "$PSScriptRoot/daily-backup.ps1" -Config $Config -Register -At $At
}
