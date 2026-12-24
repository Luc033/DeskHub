#requires -Version 7.4
param([Parameter(Mandatory)][string]$ReportDirectory,[string]$BackupDirectory,
 [ValidatePattern('^[a-z0-9_-]+$')][string]$Project='deskhub',[switch]$Once,
 [switch]$CheckInternet,[switch]$SkipDocker)
$ErrorActionPreference='Stop'
$dir=(Resolve-Path -LiteralPath $ReportDirectory).Path
$gate=[Threading.Mutex]::new($false,"Local\DeskHubCollector-$Project")
if(!$gate.WaitOne(0)){throw 'Coletor em execução'}
$values=@{}
$last=@{}
$history=@()
function Measure-Group($name,$seconds,[scriptblock]$read){
 if($last[$name] -and ($now-$last[$name]).TotalSeconds -lt $seconds){return}
 $last[$name]=$now
 try{$result=& $read;if($null -eq $result){throw 'Sem leitura'}
 $values[$name]=@{at=$now.ToString('o');value=$result}
 }catch{$values.Remove($name)}
}
try{
 do{
 $now=[datetime]::UtcNow
 Measure-Group cpu 15 {
  $cpu=Get-CimInstance Win32_Processor -OperationTimeoutSec 3|Select-Object -First 1
  if($null -ne $cpu.LoadPercentage){@{percent=$cpu.LoadPercentage;mhz=$cpu.CurrentClockSpeed;model=$cpu.Name.Trim()}}
 }
 Measure-Group memory 15 {
  $os=Get-CimInstance Win32_OperatingSystem -OperationTimeoutSec 3
  @{total=[math]::Round($os.TotalVisibleMemorySize/1MB,2);free=[math]::Round($os.FreePhysicalMemory/1MB,2);uptime=[int]((Get-Date)-$os.LastBootUpTime).TotalSeconds}
 }
 Measure-Group disks 60 {
  $scopes=@{Windows=$env:windir;Projeto=$PSScriptRoot;Backups=$BackupDirectory}
  $vol=@{}
  foreach($key in $scopes.Keys){
   if(!$scopes[$key]){continue}
   $drive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($scopes[$key]))
   if(!$vol[$drive.Name]){$vol[$drive.Name]=@{scopes=@();total=[math]::Round($drive.TotalSize/1GB,2);free=[math]::Round($drive.AvailableFreeSpace/1GB,2)}}
   $vol[$drive.Name].scopes+=$key
  }
  ,@($vol.Values)
 }
 Measure-Group gpu 30 {
  $engines=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -OperationTimeoutSec 3
  $loads=@($engines|Where-Object {$_.Name -match 'engtype_3D$'}|Group-Object { $_.Name -replace '^pid_\d+_','' } | ForEach-Object {($_.Group|Measure-Object UtilizationPercentage -Sum).Sum})
  if($loads.Count){[math]::Min(100.0,[double]($loads|Measure-Object -Maximum).Maximum)}
 }
 Measure-Group temp 15 {
  # Only use an explicitly labelled CPU sensor. ACPI thermal zones are not CPU temperatures.
  $sensor=Get-CimInstance Win32_TemperatureProbe -OperationTimeoutSec 3 |Where-Object {$_.Description -match 'CPU|Processor' -and $null -ne $_.CurrentReading}|Select-Object -First 1
  if($sensor -and $sensor.CurrentReading -gt 0 -and $sensor.CurrentReading -lt 1300){$sensor.CurrentReading/10.0}
 }
 Measure-Group network 30 {
  $adapter=Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface -OperationTimeoutSec 3|Where-Object Name -NotMatch 'Virtual|Loopback|Hyper-V'|Sort-Object BytesTotalPersec -Descending|Select-Object -First 1
  if($adapter -and $null -ne $adapter.BytesReceivedPersec -and $null -ne $adapter.BytesSentPersec){@{rx=[double]$adapter.BytesReceivedPersec;tx=[double]$adapter.BytesSentPersec}}
 }
 if($CheckInternet){Measure-Group latency 60 {
  $client=[Net.Sockets.TcpClient]::new()
  try{$timer=[Diagnostics.Stopwatch]::StartNew()
   if($client.ConnectAsync('www.microsoft.com',443).Wait(2500)){$timer.ElapsedMilliseconds}
  }finally{$client.Dispose()}
 }}
 if(!$SkipDocker){Measure-Group docker 90 {
  $job=Start-ThreadJob -ArgumentList $Project -ScriptBlock { param($project)
   $ids=docker ps --filter "label=com.docker.compose.project=$project" -q
   if($ids -and !$LASTEXITCODE){docker stats --no-stream --format '{{.CPUPerc}} {{.MemUsage}}' @ids}
  }
  try{if(Wait-Job $job -Timeout 8){
   $rows=@(Receive-Job $job -ErrorAction Stop)
   $cpu=0;$ram=0
   foreach($row in $rows){
    if($row -notmatch '^([\d.]+)%\s+([\d.]+)([KMG]iB)'){throw 'Formato'}
    $cpu+=[double]$Matches[1];$ram+=[double]$Matches[2]*@{KiB=0.0009765625;MiB=1;GiB=1024}[$Matches[3]]
   }
   if($rows.Count){@{count=$rows.Count;percent=$cpu;memory=[math]::Round($ram,1)}}
  }}finally{Remove-Job $job -Force}
 }}
 $history=@($history+@(@{at=$now.ToString('o');cpu=$values.cpu.value.percent;ram=$values.memory.value.free})|Select-Object -Last 30)
 $temp=Join-Path $dir ([guid]::NewGuid().ToString('N')+'.tmp')
 @{version=1;checked=$now.ToString('o');metrics=$values;history=$history}|ConvertTo-Json -Depth 8 -Compress|Set-Content -LiteralPath $temp -Encoding utf8
 [IO.File]::Move($temp,(Join-Path $dir 'telemetry.json'),$true)
 if(!$Once){Start-Sleep -Seconds ([math]::Max(1,15-([datetime]::UtcNow-$now).TotalSeconds))}
 }while(!$Once)
}finally{$gate.ReleaseMutex();$gate.Dispose()}
