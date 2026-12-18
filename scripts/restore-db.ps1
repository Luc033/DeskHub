param(
  [Parameter(Mandatory)][string]$BackupFile,
  [Parameter(Mandatory)][ValidatePattern('^deskhub_restore_[a-z0-9_]{1,40}$')][string]$Target,
  [Parameter(Mandatory)][string]$ConfirmTarget
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$false
if ($Target -cne $ConfirmTarget) {throw 'Destino nao confirmado'}
$meta = Get-Content -Raw -LiteralPath "$BackupFile.json" | ConvertFrom-Json
if ((Get-FileHash -LiteralPath $BackupFile -Algorithm SHA256).Hash -ne $meta.sha256) {throw 'SHA-256 divergente'}
# Somente uma nova instancia em memoria, sem portas ou volumes persistentes.
$container = docker run --rm -d --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=$Target --pull=never deskhub-postgres:16.16-r1
if ($LASTEXITCODE -or !$container) {throw 'Falha ao iniciar instancia isolada'}
try {
  for($i=0;$i -lt 45;$i++){
    docker exec $container pg_isready -h 127.0.0.1 -U postgres -d $Target | Out-Null
    if (!$LASTEXITCODE) {break}
    Start-Sleep -Seconds 1
  }
  if ($LASTEXITCODE) {throw 'Banco temporario indisponivel'}
  docker cp $BackupFile "${container}:/tmp/restore.dump"
  if ($LASTEXITCODE) {throw 'Falha ao copiar'}
  docker exec $container pg_restore -U postgres -d $Target --no-owner --no-acl --single-transaction --exit-on-error /tmp/restore.dump 2>$null
  if ($LASTEXITCODE) {throw 'Falha ao restaurar'}
  docker exec $container psql -U postgres -d $Target -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM users' | Out-Null
  if ($LASTEXITCODE) {throw 'Validacao falhou'}
  Write-Output "Restauracao isolada validada: $Target"
} finally {docker stop $container | Out-Null}
