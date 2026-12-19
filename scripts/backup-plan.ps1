param([Parameter(Mandatory)][string]$Directory,[ValidateRange(1,365)][int]$Daily=7,[ValidateRange(1,52)][int]$Weekly=4)
# Read-only. Never removes existing files.
$items=Get-ChildItem -LiteralPath $Directory -Filter 'DeskHub_*.dump.age.json' -File | ForEach-Object {
 $m=Get-Content $_.FullName -Raw|ConvertFrom-Json
 $file=$_.FullName -replace '\.json$',''
 if($m.restored -and $m.encrypted -eq 'age' -and (Get-FileHash -LiteralPath $file).Hash -eq $m.sha256){
  [pscustomobject]@{Date=[datetime]$m.utc;Archive=$_.Name;Validation=$m.restored;Environment=$m.environment}
 }
}
foreach($group in ($items | Group-Object Environment)){
 $sorted=$group.Group|Sort-Object Date -Descending
 $keep=@($sorted|Group-Object {$_.Date.Date}|ForEach-Object {$_.Group[0]}|Sort-Object Date -Descending|Select-Object -First $Daily)
 $keep+=@($sorted|Group-Object {$_.Date.AddDays(-(([int]$_.Date.DayOfWeek+6)%7)).Date}|ForEach-Object {$_.Group[0]}|Sort-Object Date -Descending|Select-Object -First $Weekly)
 $sorted|Select-Object *,@{n='Keep';e={$_ -in $keep}}
}
