#requires -Version 7.4
[CmdletBinding(DefaultParameterSetName='Create')]
param(
 [Parameter(Mandatory,ParameterSetName='Create')][ValidatePattern('^age1[a-z0-9]+$')][string]$Recipient,
 [Parameter(Mandatory,ParameterSetName='Restore')][string]$Archive,
 [string]$Identity,
 [switch]$ContainerSocket,
 [string]$ProjectRoot=(Split-Path $PSScriptRoot -Parent),
 [string]$Directory=(Join-Path $env:LOCALAPPDATA 'DeskHub\Protected'),
 [ValidatePattern('^[a-zA-Z0-9_-]{1,32}$')][string]$EnvironmentName='local'
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$Directory=[IO.Path]::GetFullPath($Directory)
$project=(Resolve-Path -LiteralPath $ProjectRoot).Path
if ($Directory.StartsWith($project,[StringComparison]::OrdinalIgnoreCase)) {throw 'Destino dentro do repositorio'}
if ($Identity) {
  $Identity=(Resolve-Path -LiteralPath $Identity).Path
  if ($Identity.StartsWith($Directory,[StringComparison]::OrdinalIgnoreCase) -or
      ($Archive -and (Split-Path $Identity) -eq (Split-Path (Resolve-Path -LiteralPath $Archive).Path))) {throw 'Separe a identidade do backup'}
}
if ($Archive -and !$Identity){throw 'Identidade de recuperacao obrigatoria'}
function Set-PrivateDirectory([string]$Path) {
  New-Item -ItemType Directory -Path $Path | Out-Null
  $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  icacls $Path /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
}
if (!(Test-Path -LiteralPath $Directory)){Set-PrivateDirectory $Directory}
$allowed=@([Security.Principal.WindowsIdentity]::GetCurrent().User.Value,'S-1-5-18')
foreach($rule in (Get-Acl -LiteralPath $Directory).Access){
 if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value -notin $allowed){throw 'Use uma pasta privada nova'}
}
$lock=[IO.File]::Open((Join-Path $Directory '.running'),'OpenOrCreate','ReadWrite','None')
$temp=Join-Path $Directory ([guid]::NewGuid().ToString('N'))
try {
 Set-PrivateDirectory $temp
 if(!$Archive){
   $plain=& "$PSScriptRoot/backup-db.ps1" -Directory $temp -ContainerSocket:$ContainerSocket -ProjectRoot $project
   $meta=Get-Content -Raw -LiteralPath "$plain.json"|ConvertFrom-Json
   $name="DeskHub_$($meta.version)_$([IO.Path]::GetFileName($plain)).age"
   $Archive=Join-Path $Directory $name
   age -r $Recipient -o $Archive $plain
   $manifest=[ordered]@{version=$meta.version;utc=$meta.utc;environment=$EnvironmentName;encrypted='age';bytes=(Get-Item $Archive).Length;sha256=(Get-FileHash $Archive).Hash;plainHash=$meta.sha256;catalog=$true;restored=$null}
   $manifest | ConvertTo-Json | Set-Content -LiteralPath "$Archive.json"
 }
 $meta=Get-Content -Raw -LiteralPath "$Archive.json" | ConvertFrom-Json
 if((Get-FileHash -LiteralPath $Archive).Hash -ne $meta.sha256 -or $meta.bytes -lt 100){throw 'Arquivo protegido invalido'}
 if($Identity){
   $plain=Join-Path $temp 'restore.dump'
   age -d -i $Identity -o $plain $Archive
   if((Get-FileHash $plain).Hash -ne $meta.plainHash){throw 'Dump divergente'}
   @{sha256=$meta.plainHash}|ConvertTo-Json|Set-Content -LiteralPath "$plain.json"
   & "$PSScriptRoot/restore-db.ps1" -BackupFile $plain -Target deskhub_restore_check -ConfirmTarget deskhub_restore_check | Out-Null
   $meta.restored=[datetime]::UtcNow.ToString('o')
   $meta|ConvertTo-Json|Set-Content -LiteralPath "$Archive.json"
 }
 $Archive
} finally {
 try {
   if(Test-Path -LiteralPath $temp){
     $actual=(Resolve-Path -LiteralPath $temp).Path
     if((Split-Path $actual) -eq $Directory -and (Split-Path $actual -Leaf) -match '^[a-f0-9]{32}$'){
       Get-ChildItem -LiteralPath $actual -File -Force | Remove-Item -Force
       Remove-Item -LiteralPath $actual
     }
   }
 } finally {$lock.Dispose()}
}
