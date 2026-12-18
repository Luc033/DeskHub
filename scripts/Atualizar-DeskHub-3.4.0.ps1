#Requires -Version 7.4
param([switch]$SomenteDiagnostico)
# DeskHub 3.3.4 -> 3.4.0. Salve os rascunhos e feche as abas antes de executar.
$ErrorActionPreference = 'Stop'
$PSNativeCommandArgumentPassing = 'Standard'
Set-Location 'K:\Projetos\DeskHub'
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if ((git remote get-url origin) -notmatch 'github.com[:/]Luc033/DeskHub(\.git)?$') { throw 'Confira o repositório.' }
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Preserve as alterações e confira a branch.' }
git fetch origin main --tags
if ((git rev-parse 'v3.3.4^{commit}') -ne 'b586d938fc176eb1e76f57abe4f487b3dc62fe6c') { throw 'Tag inesperada.' }
$tagRemota = git ls-remote --exit-code origin refs/tags/v3.4.0
if (!$tagRemota -or ($tagRemota -split '\s+')[0] -ne (git rev-parse refs/tags/v3.4.0)) { throw 'Tag de destino ausente ou divergente.' }
$antes = git rev-parse HEAD
$destino = git rev-parse 'v3.4.0^{commit}'
git merge-base --is-ancestor v3.3.4 HEAD
git merge-base --is-ancestor HEAD v3.4.0
git merge-base --is-ancestor v3.4.0 origin/main
if ($antes -ne $destino) { git diff --exit-code v3.3.4 HEAD -- frontend backend docker-compose.yml }
$nova = '20261218000200_emoji_catalog'
$diff = @(git diff --name-status v3.3.4 v3.4.0 -- backend/prisma/migrations)
if ($diff.Count -ne 1 -or $diff[0] -ne "A`tbackend/prisma/migrations/$nova/migration.sql") { throw 'Divergência de migrations.' }
docker compose config -q
docker compose ps
$pg = docker compose ps -q postgres
if (!$pg) { throw 'PostgreSQL do projeto não encontrado.' }
$volume = docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}' $pg
if ($volume -notmatch 'postgres_data$') { throw 'Confira o volume do banco.' }
Write-Host "PostgreSQL $pg / $volume"
docker compose exec -T backend npm run db:check
function Conferir-Historico([int]$Quantidade) {
    $sql = 'SELECT migration_name, checksum, CASE WHEN rolled_back_at IS NOT NULL THEN 2 WHEN finished_at IS NULL THEN 0 ELSE 1 END FROM public."_prisma_migrations" ORDER BY migration_name, started_at'
    $linhas = @($sql | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"')
    $esperadas = @(Get-ChildItem backend/prisma/migrations -Directory | Where-Object { $Quantidade -eq 23 -or $_.Name -cne $nova } | Select-Object -ExpandProperty Name)
    if ($esperadas.Count -ne $Quantidade) { throw "Esperadas $Quantidade pastas, encontradas $($esperadas.Count)." }
    $aplicadas = @()
    $problemas = @()
    $revertidas = @()
    foreach ($linha in $linhas) {
        if ($linha -cnotmatch '^([a-zA-Z0-9_]+)[|]([a-fA-F0-9]{64})[|]([012])$') { throw 'Linha inesperada na saída do psql. Verifique o histórico.' }
        $nomeMig,$hash,$estadoMig = $Matches[1],$Matches[2],$Matches[3]
        if ($estadoMig -eq '2') { $revertidas += $nomeMig; continue }
        if ($estadoMig -eq '0') { $problemas += "Inacabada: $nomeMig"; continue }
        if ($nomeMig -cin $aplicadas) { $problemas += "Aplicada em duplicidade: $nomeMig" }
        $aplicadas += $nomeMig
        if ($nomeMig -cnotin $esperadas) { $problemas += "Inesperada: $nomeMig"; continue }
        $sqlLocal = "backend/prisma/migrations/$nomeMig/migration.sql"
        if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sqlLocal).Hash -ne $hash) { $problemas += "Checksum divergente: $nomeMig" }
    }
    foreach ($nomeMig in $esperadas) {
        if ($nomeMig -cnotin $aplicadas) { $problemas += "Ausente: $nomeMig" }
    }
    Write-Host "Histórico: $($linhas.Count) registros, $($aplicadas.Count) aplicadas, $Quantidade esperadas, $($revertidas.Count) tentativas revertidas."
    foreach ($item in $revertidas) { Write-Host "Tentativa revertida: $item" }
    if ($problemas.Count) { throw ($problemas -join [Environment]::NewLine) }
    Write-Host 'Nomes e checksums conferidos.'
}
if ($antes -eq $destino) {
    Conferir-Historico 23
    docker compose exec -T backend npx prisma migrate status
    docker compose exec -T frontend node -p "require('./package.json').version"
    Write-Host 'Código e histórico já atualizados. Confira serviços e versão exibida. Nenhum SQL reaplicado.'
    return
}
Conferir-Historico 22
docker compose exec -T backend npx prisma migrate status
if ($SomenteDiagnostico) { Write-Host 'Diagnóstico concluído. Nenhuma migration aplicada pelo script.'; return }

$dir = Join-Path $HOME 'DeskHub-Backups'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$idTeste = [guid]::NewGuid().ToString('N')
$nome = "deskhub-334-$idTeste.dump"
$arquivo = Join-Path $dir $nome
$teste = "dh-restore-$idTeste"
Write-Host "Destino do backup: $arquivo"
if ((Read-Host 'Salvou rascunhos, fechou abas e suspendeu outras gravações? Digite SIM') -ne 'SIM') { throw 'Atualização cancelada.' }
docker compose stop frontend backend
$origem = docker compose exec -T -e "BACKUP=$nome" postgres sh -ec 'umask 077; test ! -e "/tmp/$BACKUP"; pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "/tmp/$BACKUP"; pg_restore -l "/tmp/$BACKUP" >/dev/null; sha256sum "/tmp/$BACKUP"'
docker compose cp "postgres:/tmp/$nome" "$arquivo"
$hashLocal = (Get-FileHash -Algorithm SHA256 $arquivo).Hash
if ($hashLocal -ne ($origem -split ' ')[0]) { throw 'Backup divergente.' }
Set-Content "$arquivo.sha256" $hashLocal
Set-Content "$arquivo.commit" $antes
docker run -d --name $teste --network none --rm --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
try {
docker cp $arquivo "${teste}:/tmp/backup.dump"
docker exec $teste sh -ec 'for i in $(seq 1 60); do pg_isready -U postgres -h 127.0.0.1 && exit 0; sleep 1; done; exit 1'
docker exec $teste pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres /tmp/backup.dump
$contagem = 'SELECT (SELECT count(*) FROM "Attendance"),(SELECT count(*) FROM users),(SELECT count(*) FROM "DailyKpi"),(SELECT count(*) FROM dh_search),(SELECT count(*) FROM "Emoji"),(SELECT count(*) FROM "CnpjSnapshot")'
$real = $contagem | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
$copia = $contagem | docker exec -i $teste psql -XAt -v ON_ERROR_STOP=1 -U postgres -d postgres
if ($real -ne $copia) { throw 'Contagens divergentes.' }
} finally { docker stop $teste }
Write-Host "Restauração conferida. Backup: $arquivo"

git merge --ff-only v3.4.0
if ((git rev-parse HEAD) -ne $destino -or (git status --porcelain)) { throw 'Código inesperado.' }
$hashSQL = (Get-FileHash "backend/prisma/migrations/$nova/migration.sql").Hash
if ($hashSQL -ne '720cbd7ca15b4efa4defc989aedbe472e1f38be1c3c4a7c6d5d02648170254e4') { throw 'Checksum da migration divergente.' }
docker compose config -q
if ((docker compose ps -q postgres) -ne $pg) { throw 'Projeto ou banco mudou.' }
docker compose --progress plain build backend
docker compose --progress plain build frontend
docker compose run --rm --no-deps backend npx prisma generate
docker compose run --rm --no-deps backend npm run db:check
Conferir-Historico 22
$pastas = @(Get-ChildItem backend/prisma/migrations -Directory)
if ($pastas.Count -ne 23 -or $nova -notin $pastas.Name) { throw 'Conjunto de migrations inesperado.' }
$PSNativeCommandUseErrorActionPreference = $false
try {
    $estado = docker compose run --rm --no-deps backend npx prisma migrate status 2>&1 | Out-String
    $codigo = $LASTEXITCODE
} finally { $PSNativeCommandUseErrorActionPreference = $true }
Write-Host $estado
if ($codigo -ne 1 -or $estado -notmatch "not yet been applied:\s+$nova\s" -or $estado -match 'failed|diverged|P[0-9]{4}') { throw 'Confirme que apenas a migration de emojis está pendente.' }

Get-Content "backend/prisma/migrations/$nova/migration.sql"
if ((Read-Host "Aplicar somente $nova e recriar backend e frontend? Digite SIM") -ne 'SIM') { throw 'Migração cancelada. Serviços permanecem parados.' }
if ((docker compose ps -q postgres) -ne $pg -or (git status --porcelain)) { throw 'Projeto mudou.' }
Conferir-Historico 22
docker compose run --rm --no-deps backend npm run db:deploy
Conferir-Historico 23
docker compose run --rm --no-deps backend npx prisma migrate status
docker compose up -d --no-deps --force-recreate backend frontend
docker compose ps
Start-Sleep -Seconds 8
docker compose logs --tail 50 backend frontend
docker compose exec -T backend npx prisma migrate status
docker compose exec -T backend npm run db:check
docker compose exec -T frontend node -p "require('./package.json').version"
if ((docker compose ps -q postgres) -ne $pg) { throw 'Confira o banco antes de liberar o acesso.' }

$depois = $contagem | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
if ($real -ne $depois) { throw 'Contagens diferentes. Mantenha o acesso suspenso.' }
Write-Host "Backup: $arquivo. Verifique o rodapé 3.4.0 e o Hub, login, busca, KPIs e finalizados antes de liberar."
