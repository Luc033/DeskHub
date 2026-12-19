#requires -Version 7.4
param(
 [Parameter(Mandatory)][string]$Directory,
 [Parameter(Mandatory)][string]$ReportDirectory,
 [ValidatePattern('^[a-zA-Z0-9_-]{1,32}$')][string]$EnvironmentName='local',
 [ipaddress]$Address,[string]$RootCertificate,
 [switch]$BackupFailed
)
$ErrorActionPreference='Stop'
$destination=(Resolve-Path -LiteralPath $ReportDirectory).Path
if($destination -eq (Resolve-Path -LiteralPath $Directory).Path){throw 'Use pastas distintas'}
$now=[datetime]::UtcNow
$report=[ordered]@{
 checked=$now.ToString('o');backup='missing';latest=$null;restored=$null
 storage='unknown';docker='unknown';tls='unchecked'
}
$invalid=$false
foreach($item in Get-ChildItem -LiteralPath $Directory -Filter 'DeskHub_*.dump.age.json' -File){
 try{
  $m=Get-Content -Raw -LiteralPath $item.FullName | ConvertFrom-Json
  if($m.environment -ne $EnvironmentName){continue}
  $archive=Get-Item -LiteralPath ($item.FullName -replace '\.json$','')
  $time=([datetime]$m.utc).ToUniversalTime()
  if($time -gt $now -or $m.encrypted -ne 'age' -or $m.catalog -ne $true -or $archive.Length -ne $m.bytes -or
    $archive.Length -lt 100 -or (Get-FileHash -LiteralPath $archive.FullName).Hash -ne $m.sha256){throw 'invalid'}
  if(!$report.latest -or $time -gt [datetimeoffset]::Parse($report.latest).UtcDateTime){
    $report.latest=$time.ToString('o')
    $report.backup=if($time -lt $now.AddHours(-26)){'late'}else{'ok'}
  }
  if($m.restored){
    $date=([datetime]$m.restored).ToUniversalTime()
    if($date -lt $time -or $date -gt $now){throw 'invalid'}
    if(!$report.restored -or $date -gt [datetimeoffset]::Parse($report.restored).UtcDateTime){$report.restored=$date.ToString('o')}
  }
 } catch {$invalid=$true}
}
if($invalid){$report.backup='invalid'}
if($BackupFailed){$report.backup='failed'}
try {
 $volumes=@(& "$PSScriptRoot/check-storage.ps1" -BackupDirectory $Directory -SkipDocker)
 $report.storage=if('Critico' -in $volumes.Status){'critical'}elseif('Atencao' -in $volumes.Status){'warning'}else{'ok'}
 $job=Start-ThreadJob { docker system df --format json *> $null; $LASTEXITCODE }
 try{
  if((Wait-Job $job -Timeout 8) -and (Receive-Job $job) -eq 0){$report.docker='ok'}
 }finally{Remove-Job $job -Force}
} catch {}
if($Address -and $RootCertificate){
 try{
   $tls=@(& "$PSScriptRoot/check-https.ps1" -Address $Address -RootCertificate $RootCertificate)
   $report.tls=if($tls | Where-Object {$_.RenewalDue -or $_.RootExpires -lt (Get-Date).AddDays(30)}){'warning'}else{'ok'}
 }catch{$report.tls='failed'}
}
$temp=Join-Path $destination ([guid]::NewGuid().ToString('N')+'.tmp')
$report | ConvertTo-Json | Set-Content -LiteralPath $temp
[IO.File]::Move($temp,(Join-Path $destination 'status.json'),$true)
[pscustomobject]$report
