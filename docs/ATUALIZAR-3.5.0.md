# DeskHub 3.5.0 • Atualização local no Windows

Candidata de homologação a partir de `v3.4.1` (23 migrações válidas). O ensaio automatizado usou somente PostgreSQL 16 descartável. Use uma cópia isolada com dados sintéticos para homologar. Reserve a instalação real para depois da autorização. Os comandos abaixo são para o Compose de desenvolvimento no mesmo diretório da instalação, com PowerShell 7.4 ou superior.

## Antes de gravar

Salve os atendimentos, feche as abas, suspenda outras gravações e proteja o `.env`. Confira o espaço no Windows e no Docker, incluindo espaço para os builds e a restauração. Use a mesma janela. Interrompa o procedimento se houver erros, mudança de volume ou histórico divergente. A imagem do banco deve continuar sendo a da instalação. Este roteiro pressupõe o PostgreSQL do projeto já em execução.

```powershell
Set-Location 'K:\Projetos\DeskHub'
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Get-PSDrive C,K
docker system df
docker compose config -q
docker compose ps
if (git status --porcelain) { throw 'Preserve as alterações locais antes de continuar.' }
$base = git rev-parse 'v3.4.1^{commit}'
if ($base -ne 'c1dff184e4b14c762d618d0a23673469fcaa4540') { throw 'Base inesperada.' }
$destino = git rev-parse 'codex/deskhub-3.5.0^{commit}'
git merge-base --is-ancestor $base $destino
$nova = '20261218000300_description_shortcuts'
$mudancas = @(git diff --name-status $base $destino -- backend/prisma/migrations)
if ($mudancas.Count -ne 1 -or $mudancas[0] -ne "A`tbackend/prisma/migrations/$nova/migration.sql") { throw 'Confira o SQL.' }
$pg = docker compose ps -q postgres
if (!$pg) { throw 'Banco local indisponível.' }
$volume = docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}' $pg
if ($volume -notmatch 'postgres_data$') { throw 'Volume inesperado.' }
Write-Host "Banco $pg no volume $volume"
function Invoke-DeskHubSql($sql) {
  $sql | docker exec -i $pg sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
}
function Test-DeskHubHistory([int]$n) {
  $rows = @(Invoke-DeskHubSql 'SELECT migration_name,checksum,finished_at IS NOT NULL FROM _prisma_migrations WHERE rolled_back_at IS NULL ORDER BY migration_name')
  $dirs = @(Get-ChildItem backend/prisma/migrations -Directory | Sort-Object Name)
  if ($rows.Count -ne $n) { throw 'Quantidade de migrações divergente.' }
  for ($i=0; $i -lt $n; $i++) {
    $dir=$dirs[$i]
    $hash=(Get-FileHash "$($dir.FullName)/migration.sql" -Algorithm SHA256).Hash
    if ($rows[$i] -ne "$($dir.Name)|$hash|t") { throw "Confira $($dir.Name)" }
  }
}
Test-DeskHubHistory 23
```

## Backup e teste de restauração

O backup contém dados pessoais. Escolha uma pasta privada, fora do Git, e mantenha o arquivo e o hash em segurança. O banco de teste precisa de memória suficiente. A cópia usa o formato binário do PostgreSQL e não passa por redirecionamento de texto.

```powershell
docker compose stop frontend backend
$dir='K:\DeskHub-Backups'
New-Item -ItemType Directory -Force $dir | Out-Null
$id='dh350-'+[guid]::NewGuid().ToString('N')
$file=Join-Path $dir "$id.dump"
$sum=docker exec -e "FILE=/tmp/$id.dump" $pg sh -ec 'umask 077; pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$FILE"; pg_restore -l "$FILE" >/dev/null; sha256sum "$FILE"'
docker cp "${pg}:/tmp/$id.dump" $file
$hash=(Get-FileHash $file -Algorithm SHA256).Hash
if ($hash -ne ($sum -split ' ')[0]) { throw 'Backup divergente.' }
Set-Content "$file.sha256" $hash
Set-Content "$file.base" $base
$count='SELECT (SELECT count(*) FROM users),(SELECT count(*) FROM "Attendance"),(SELECT count(*) FROM "DailyKpi"),(SELECT count(*) FROM dh_search),(SELECT count(*) FROM "CnpjSnapshot"),(SELECT count(*) FROM "Emoji")'
$before=Invoke-DeskHubSql $count
docker run --rm -d --name $id --network none --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
try {
  docker exec $id sh -ec 'for i in $(seq 1 60); do pg_isready -h 127.0.0.1 -U postgres && exit 0; sleep 1; done; exit 1'
  docker cp $file "${id}:/tmp/check.dump"
  docker exec $id pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres /tmp/check.dump
  $copy=$count | docker exec -i $id psql -XAt -v ON_ERROR_STOP=1 -U postgres -d postgres
  if (!$copy -or $before -ne $copy) { throw 'Contagens divergentes.' }
} finally { docker stop $id }
Write-Host "Backup verificado em $file"
```

## Preparação em série

A branch local deve corresponder ao código revisado. Verifique o hash do destino. A versão não adiciona pacotes npm. Se o ambiente já tiver imagens compatíveis, use os volumes montados e gere o cliente Prisma. Para construir imagens quando necessário, execute separadamente `docker compose build backend` e, somente depois que terminar, `docker compose build frontend`. Reaproveite o cache. PostgreSQL e analisador não precisam de rebuild.

```powershell
git switch codex/deskhub-3.5.0
if ((git rev-parse HEAD) -ne $destino -or (git status --porcelain)) { throw 'Código inesperado.' }
if ((Get-FileHash "backend/prisma/migrations/$nova/migration.sql").Hash -ne 'C3A8357CC22E117AEDB1AD0B2AFD2714CAF4FA98920BC758152A3DE33A6436D1') { throw 'SQL inesperado.' }
if (@(Get-ChildItem backend/prisma/migrations -Directory).Count -ne 24) { throw 'Conjunto incorreto.' }
docker compose config -q
docker compose run --rm --no-deps backend npx prisma validate
docker compose run --rm --no-deps backend npx prisma generate
docker compose run --rm --no-deps backend npm run db:check
Test-DeskHubHistory 23
Get-Content "backend/prisma/migrations/$nova/migration.sql"
```

## Aplicação após autorização

A única mudança de esquema é a nova tabela `DescriptionShortcut`. Ela pertence a `users` e guarda nome (80), descrição de uma linha (500), tipo, modificador, tecla, estado e datas. A chave única por proprietário, grupo e dígito, com as restrições de domínio, limita cada conta a 30 posições. Não há carga inicial nem atualização de atendimentos.

```powershell
if ((docker compose ps -q postgres) -ne $pg -or (git rev-parse HEAD) -ne $destino -or (git status --porcelain)) { throw 'Ambiente alterado.' }
Test-DeskHubHistory 23
docker compose run --rm --no-deps backend npm run db:deploy
Test-DeskHubHistory 24
if ($before -ne (Invoke-DeskHubSql $count)) { throw 'Contagens divergentes.' }
docker compose up -d --no-deps --force-recreate backend
docker compose exec -T backend npx prisma migrate status
docker compose exec -T backend npm run db:check
docker compose up -d --no-deps --force-recreate frontend
docker compose exec -T frontend node -p "require('./package.json').version"
docker compose ps
if ((docker compose ps -q postgres) -ne $pg) { throw 'Banco inesperado.' }
```

Confirme o rodapé V3.5.0, login, atalhos, busca, KPIs, Hub, leitura de finalizados e os dois editores. Se houver falha, mantenha as gravações suspensas. Para recuar a aplicação em uma instalação cuja base confirmada era 3.4.1, volte ao código daquele commit e regenere o cliente com os serviços de aplicação parados. A tabela nova pode permanecer. Nunca sobrescreva o banco de origem para testar o backup. Se for preciso recuperar dados, restaure primeiro em uma instância isolada e confira escopo, perdas potenciais e autorização.
