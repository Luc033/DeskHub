#requires -Version 7.4
# Use a separate pwsh process and a disposable Compose project.
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:COMPOSE_DISABLE_ENV_FILE='1'
$proj='dh357'+[guid]::NewGuid().ToString('N').Substring(0,8)
$dir=Join-Path ([IO.Path]::GetTempPath()) $proj; New-Item -ItemType Directory "$dir\report","$dir\keys" | Out-Null
$env:COMPOSE_PROJECT_NAME=$proj
$env:COMPOSE_FILE="$dir\compose.yml"
@'
services:
  postgres:
    image: deskhub-postgres:16.16-r1
    network_mode: none
    healthcheck:
      test: ["CMD","pg_isready","-h","127.0.0.1","-U","postgres","-d","deskhub_test"]
      interval: 1s
      timeout: 2s
      retries: 30
    tmpfs:
      - /var/lib/postgresql/data
    environment:
      POSTGRES_DB: deskhub_test
      POSTGRES_HOST_AUTH_METHOD: trust
'@ | Set-Content $env:COMPOSE_FILE
$secret=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
$secret | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -NoNewline "$dir\password"
age-keygen -o "$dir\keys\qa.identity" 2>$null
$pub=age-keygen -y "$dir\keys\qa.identity"
@{project=$proj;recipient=$pub;directory="$dir\encrypted";credential="$dir\password";reportDirectory="$dir\report"}|ConvertTo-Json|Set-Content "$dir\qa.json"
try{
docker compose up -d --pull never --no-build
$id=docker compose ps -q postgres
if(!$id -or (docker inspect -f '{{.HostConfig.NetworkMode}}' $id) -ne 'none'){throw 'isolation'}
for($i=0;$i -lt 30;$i++){
 if((docker inspect -f '{{.State.Health.Status}}' $id) -eq 'healthy'){break}
 Start-Sleep 1
}
if($i -eq 30){throw 'PostgreSQL indisponível'}
"CREATE ROLE deskhub_backup LOGIN; CREATE TABLE users(id int primary key); INSERT INTO users VALUES (1); GRANT SELECT ON users TO deskhub_backup;" | docker exec -i $id psql -U postgres -d deskhub_test -v ON_ERROR_STOP=1
& ./scripts/daily-backup.ps1 -Config "$dir\qa.json" -Register -WhatIf
& ./scripts/daily-backup.ps1 -Config "$dir\qa.json" | Format-List
$arc=(Get-ChildItem "$dir\encrypted" -Filter '*.age').FullName
if(!$arc){throw 'missing'}
& ./scripts/protected-backup.ps1 -Archive $arc -Identity "$dir\keys\qa.identity" -Directory "$dir\encrypted" | Out-Null
function Test-DeskHubReport {& ./scripts/operations-report.ps1 -Directory "$dir\encrypted" -ReportDirectory "$dir\report" -EnvironmentName $proj}
$m=Test-DeskHubReport
if($m.backup -ne 'ok' -or !$m.restored){throw 'restore'}
'Restore OK'
if((Split-Path $arc) -ne "$dir\encrypted"){throw 'Destino inesperado'}
Add-Content $arc 'corrupt synthetic archive'
if((Test-DeskHubReport).backup -ne 'invalid'){throw 'corruption'}
'Corruption detected'
} finally {docker compose down --timeout 3}
