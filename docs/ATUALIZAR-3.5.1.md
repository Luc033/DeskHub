# DeskHub 3.5.1 • Atualização local no Windows

Atualização a partir de `v3.5.0` (24 migrações válidas). O ensaio automatizado usou PostgreSQL 16 descartável. Use uma cópia isolada com dados sintéticos para homologar. Os comandos abaixo são para o Compose de desenvolvimento no mesmo diretório da instalação, com PowerShell 7.4 ou superior.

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
$base = git rev-parse 'v3.5.0^{commit}'
if ($base -ne '227cb80877340d1877ffe4c9429bdc6f50018108') { throw 'Base inesperada.' }
git fetch origin tag v3.5.1
$destino = git rev-parse 'v3.5.1^{commit}'
git merge-base --is-ancestor $base $destino
git diff --exit-code $base $destino -- backend/prisma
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
Test-DeskHubHistory 24
```

## Backup e teste de restauração

O backup contém dados pessoais. Escolha uma pasta privada, fora do Git, e mantenha o arquivo e o hash em segurança. O banco de teste precisa de memória suficiente. A cópia usa o formato binário do PostgreSQL e não passa por redirecionamento de texto.

```powershell
docker compose stop frontend backend
$dir='K:\DeskHub-Backups'
New-Item -ItemType Directory -Force $dir | Out-Null
$id='dh351-'+[guid]::NewGuid().ToString('N')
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


## Instalação da versão 3.5.1

A 3.5.1 mantém as 24 migrations da 3.5.0. Não há alteração de schema, nova migration, pacote adicional ou motivo para reconstruir o PostgreSQL e o analisador de NF-e. Se a máquina já usa os volumes de desenvolvimento e as imagens da 3.5.0, os fontes montados podem ser recarregados automaticamente. Reinicie os dois serviços para validar a mesma versão em conjunto. O roteiro abaixo é para uma janela de manutenção e pressupõe que o banco e o analisador estão disponíveis.

```powershell
git switch --detach v3.5.1
if ((git rev-parse HEAD) -ne $destino) { throw 'Confira a revisão local.' }
docker compose config -q
Test-DeskHubHistory 24
```

Apenas se for necessário reconstruir as imagens, conclua um build antes de iniciar o outro. Se o espaço estiver baixo, interrompa e confira o armazenamento do Docker e de C antes de continuar.

```powershell
docker compose build backend
docker compose build frontend
```

Suba cada serviço sem reconstruir dependências.

```powershell
docker compose up -d --no-deps --no-build backend
docker compose exec -T backend npx --no-install prisma validate
docker compose exec -T backend npx --no-install prisma migrate status
docker compose up -d --no-deps --no-build frontend
docker compose ps
if ((docker compose ps -q postgres) -ne $pg) { throw 'Confira o contêiner do banco.' }
Test-DeskHubHistory 24
if ((Invoke-DeskHubSql $count) -ne $before) { throw 'Confira as contagens antes de liberar gravações.' }
Invoke-WebRequest http://localhost:5173 -UseBasicParsing | Select-Object StatusCode
```

Reabra as abas em todos os dispositivos. Confira o rodapé 3.5.1, abra a prévia do histórico e cancele. Use uma conta de teste para conferir seleção e atalhos. Não execute os testes automatizados contra a instalação.

## Retorno à base

Salve alterações, feche as abas e suspenda gravações. Verifique se a árvore está limpa. Execute `docker compose stop frontend backend`, `git switch --detach v3.5.0` e repita a subida dos dois serviços com fontes montados. Nenhuma reversão de banco é necessária. O retorno do código preserva ajustes já confirmados e não recupera atendimentos removidos. Para recuperação de dados, valide o dump em ambiente separado e confira as diferenças antes de autorizar uma restauração.
