#requires -Version 7.4
param(
 [Parameter(Mandatory)][string]$Directory,
 [Parameter(Mandatory)][string]$ReportDirectory,
 [ValidatePattern('^[a-zA-Z0-9_-]{1,32}$')][string]$EnvironmentName='local',
 [ipaddress]$Address,[string]$RootCertificate,
 [switch]$LegacyReport,[switch]$BackupFailed
)
$ErrorActionPreference='Stop'
$destination=(Resolve-Path -LiteralPath $ReportDirectory).Path
if($destination -eq [IO.Path]::GetFullPath($Directory).TrimEnd([IO.Path]::DirectorySeparatorChar)){throw 'Use pastas distintas'}
$now=[datetime]::UtcNow
$report=[ordered]@{
 checked=$now.ToString('o');backup='missing';latest=$null;restored=$null
 storage='unknown';docker='unknown';tls='unchecked'
}
$previous=$null
$file=Join-Path $destination 'status.json'
try{if((Get-Item -LiteralPath $file).Length -le 4096){$previous=Get-Content -Raw -LiteralPath $file|ConvertFrom-Json}}catch{}
$invalid=$false
try{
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
}catch{$invalid=$true}
if($invalid){$report.backup='invalid'}
if($BackupFailed){$report.backup='failed'}
try {
 $volumes=@(& "$PSScriptRoot/check-storage.ps1" -BackupDirectory $Directory -SkipDocker)
 $report.storage=if('Critico' -in $volumes.Status){'critical'}elseif('Atencao' -in $volumes.Status){'warning'}else{'ok'}
 $report.disks=@(foreach($v in $volumes){
  @{scope=$v.Scope;free=$v.GB;total=$v.Capacity;used=[math]::Round(100-$v.Percent,1)}
 })
}catch{$report.storage="unknown"}
try{
 $job=Start-ThreadJob {
   $rows=docker system df --format '{{json .}}' 2>&1
   if($LASTEXITCODE -ne 0){
     if(($rows -join ' ') -match 'build cache usage'){return 'cacheUnavailable'}
     return 'failed'
   }
   if($LASTEXITCODE -eq 0){
     foreach($row in $rows){
       $data=ConvertFrom-Json $row
       if($data.Size -match '^[0-9.]+[kMGT]?B$'){
         @{category=$data.Type;size=$data.Size}
       }
     }
   }
 }
 try{
  if(Wait-Job $job -Timeout 8){
    $usage=@(Receive-Job $job)
    if('cacheUnavailable' -in $usage){$report.docker='cacheUnavailable'}
    elseif('failed' -in $usage){$report.docker='failed'}
    elseif($usage.Count){$report.docker='ok';$report.usage=$usage}
  }else{$report.docker="timeout"}
 }finally{Remove-Job $job -Force}
} catch {}
if($Address -and $RootCertificate){
 try{
   $tls=@(& "$PSScriptRoot/check-https.ps1" -Address $Address -RootCertificate $RootCertificate)
   $report.tls=if($tls | Where-Object {$_.RenewalDue -or $_.RootExpires -lt (Get-Date).AddDays(30)}){'warning'}else{'ok'}
 }catch{$report.tls='failed'}
}
if($LegacyReport -and $report.docker -ne 'ok'){$report.docker='unknown'}
$report.version=2
$report.success=@{}
foreach($key in 'backup','storage','docker','tls'){
 if($report[$key] -eq 'ok'){$report.success[$key]=$report.checked}
 elseif($previous.success.$key){
  try{
   $last=([datetime]$previous.success.$key).ToUniversalTime()
   if($last -le $now){$report.success[$key]=$last.ToString('o')}
  }catch{}
 }
}
$temp=Join-Path $destination ([guid]::NewGuid().ToString('N')+'.tmp')
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $temp
[IO.File]::Move($temp,(Join-Path $destination 'status.json'),$true)
[pscustomobject]$report
