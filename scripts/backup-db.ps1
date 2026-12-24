param(
  [string]$Directory = (Join-Path $env:LOCALAPPDATA 'DeskHub\Backups'),
  [switch]$ContainerSocket,
  [string]$ProjectRoot=(Split-Path -Parent $PSScriptRoot),
  [ValidateRange(0,36500)][int]$RetainDays = 0
)
$ErrorActionPreference = 'Stop'
Push-Location $ProjectRoot
$id = [guid]::NewGuid().ToString('N')
$tmp = "/tmp/$id.dump"
try {
  $root = (Get-Location).Path
  $path = [IO.Path]::GetFullPath($Directory)
  if (($path + '\').StartsWith($root + '\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Escolha pasta privada fora do projeto.' }
  New-Item -ItemType Directory -Path $path -Force | Out-Null
  $file = Join-Path $path ("DeskHub_$(Get-Date -Format yyyyMMdd_HHmmss)_$id.dump")
  if (!$ContainerSocket -and !$env:BACKUP_DB_PASSWORD) {throw 'Forneca BACKUP_DB_PASSWORD no processo de backup'}
  $container = docker compose ps -q postgres
  if ($LASTEXITCODE -or !$container) {throw 'PostgreSQL indisponivel'}
  if ($ContainerSocket) {
    # Explicit opt-in. Use the local PostgreSQL socket as the dedicated backup role only.
    $result = docker exec $container sh -ec 'umask 077; pg_dump -w -h /var/run/postgresql -Fc -U deskhub_backup -d "$POSTGRES_DB" -f "$1"; pg_restore -l "$1" >/dev/null; sha256sum "$1"' sh $tmp 2>$null
  } else {
    $result = $env:BACKUP_DB_PASSWORD | docker exec -i $container sh -ec 'read -r PGPASSWORD; export PGPASSWORD; umask 077; pg_dump -h 127.0.0.1 -Fc -U deskhub_backup -d "$POSTGRES_DB" -f "$1"; pg_restore -l "$1" >/dev/null; sha256sum "$1"' sh $tmp 2>$null
  }
  if ($LASTEXITCODE -or !$result) {throw 'Falha no dump ou catalogo'}
  docker cp "${container}:$tmp" $file
  if ($LASTEXITCODE -or (Get-Item -LiteralPath $file).Length -lt 100) {throw 'Copia incompleta'}
  $hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
  if ($hash -ne ($result -split ' ')[0]) {throw 'SHA-256 divergente'}
  $version = (Get-Content -Raw frontend/package.json | ConvertFrom-Json).version
  if ($ContainerSocket) {
    $running=docker compose exec -T backend node -p "require('./package.json').version" 2>$null
    if (!$LASTEXITCODE -and $running -match '^\d+\.\d+\.\d+$') {$version=$running}
  }
  @{sha256=$hash;utc=[DateTime]::UtcNow.ToString('o');version=$version} | ConvertTo-Json | Set-Content -LiteralPath "$file.json"
  if ($RetainDays -gt 0) {
    Get-ChildItem -LiteralPath $path -Filter 'DeskHub_*.dump' -File | Where-Object {
      $_.FullName -ne $file -and $_.LastWriteTime -lt (Get-Date).AddDays(-$RetainDays) -and
      $_.Name -match '^DeskHub_\d{8}_\d{6}_[a-f0-9]{32}\.dump$' -and (Test-Path -LiteralPath "$($_.FullName).json")
    } | ForEach-Object {
      Remove-Item -LiteralPath $_.FullName
      Remove-Item -LiteralPath "$($_.FullName).json"
    }
  }
  Write-Output $file
} finally {
  if ($container) {docker exec $container unlink $tmp 2>$null | Out-Null}
  Pop-Location
}
