param([string]$BackupDirectory="$env:LOCALAPPDATA\DeskHub\Protected",[int]$WarningGB=20,[int]$CriticalGB=10,[int]$WarningPercent=20,[int]$CriticalPercent=10,[switch]$SkipDocker)
$targets=[ordered]@{Windows='C:\';Projeto=$PSScriptRoot;Backups=$BackupDirectory}
foreach($item in $targets.GetEnumerator()){
 $p=$item.Value
 $drive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot([IO.Path]::GetFullPath($p)))
 $gb=$drive.AvailableFreeSpace/1GB
 $pct=100*$drive.AvailableFreeSpace/$drive.TotalSize
 $status=if($gb -le $CriticalGB -or $pct -le $CriticalPercent){'Critico'}elseif($gb -le $WarningGB -or $pct -le $WarningPercent){'Atencao'}else{'Normal'}
 [pscustomobject]@{Scope=$item.Key;Disk=$drive.Name;Capacity=[math]::Round($drive.TotalSize/1GB,1);GB=[math]::Round($gb,1);Percent=[math]::Round($pct,1);Status=$status}
}
if($SkipDocker){return}
try {
 $usage=docker system df 2>$null
 if($LASTEXITCODE -ne 0){throw 'Docker'}
 $usage
} catch {
 Write-Warning 'Uso interno do Docker nao verificavel. Confira o Docker Desktop e o cache de build. Nenhuma limpeza executada.'
}
