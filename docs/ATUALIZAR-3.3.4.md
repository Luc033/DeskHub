# Atualização do DeskHub 3.3.3 para 3.3.4

**Somente após a publicação e homologação da tag v3.3.4.** Para homologação antecipada, use outro checkout, PostgreSQL descartável e dados fictícios. O candidato inclui uma migration e exige atualizar backend e frontend juntos. Não reutilize o procedimento de atualização apenas do frontend.

Execute os blocos na ordem, na mesma sessão do PowerShell 7.4 ou superior. Pare ao primeiro erro. Faça uma janela de manutenção, salve e feche as abas, preserve rascunhos pendentes e suspenda outras fontes de escrita. Mantenha o mesmo diretório, .env, projeto Compose, PostgreSQL 16 e volume nomeado postgres_data. Guarde os backups com acesso restrito e criptografia. Confira espaço disponível no host e no Docker.

## 1. Conferir origem e destino

```powershell
Set-Location 'K:\Projetos\DeskHub'
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if ((git remote get-url origin) -notmatch 'github.com[:/]Luc033/DeskHub(\.git)?$') { throw 'Confira o repositório.' }
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Preserve as alterações e confira a branch.' }
git fetch origin main --tags
$antes = git rev-parse HEAD
git merge-base --is-ancestor v3.3.3 HEAD
git merge-base --is-ancestor HEAD v3.3.4
git merge-base --is-ancestor v3.3.4 origin/main
git diff --exit-code v3.3.3 HEAD -- frontend backend docker-compose.yml
$nova = '20261218000100_cnpj_snapshots'
$diff = @(git diff --name-status HEAD v3.3.4 -- backend/prisma/migrations)
if ($diff.Count -ne 1 -or $diff[0] -ne "A`tbackend/prisma/migrations/$nova/migration.sql") { throw 'Divergência de migrations.' }
docker compose config -q
docker compose ps
$pg = docker compose ps -q postgres
if (!$pg) { throw 'PostgreSQL do projeto não encontrado.' }
$volume = docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}' $pg
if ($volume -notmatch 'postgres_data$') { throw 'Confira o volume do banco.' }
Write-Host "PostgreSQL $pg / $volume"
docker compose exec -T backend npm run db:check
docker compose exec -T backend npx prisma migrate status
function Conferir-Historico([int]$Quantidade) {
    $sql = 'SELECT migration_name, checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name'
    $linhas = @($sql | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"')
    $total = 'SELECT count(*) FROM "_prisma_migrations"' | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
    if ($linhas.Count -ne $Quantidade -or [int]$total -ne $Quantidade) { throw 'Revise o histórico antes de prosseguir.' }
    foreach ($linha in $linhas) {
        $nomeMig,$hash = $linha.Split('|')
        $sqlLocal = "backend/prisma/migrations/$nomeMig/migration.sql"
        if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sqlLocal).Hash -ne $hash) { throw "Checksum divergente em $nomeMig" }
    }
}
Conferir-Historico 21
```

Se a base divergir, conclua primeiro a atualização anterior. Não edite o histórico nem marque migrations como aplicadas para contornar divergências.

## 2. Pausa, backup e ensaio de restauração

```powershell
$dir = Join-Path $HOME 'DeskHub-Backups'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$idTeste = [guid]::NewGuid().ToString('N')
$nome = "deskhub-333-$idTeste.dump"
$arquivo = Join-Path $dir $nome
$teste = "dh-restore-$idTeste"
docker compose stop frontend backend
$origem = docker compose exec -T -e "BACKUP=$nome" postgres sh -ec 'umask 077; test ! -e "/tmp/$BACKUP"; pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "/tmp/$BACKUP"; pg_restore -l "/tmp/$BACKUP" >/dev/null; sha256sum "/tmp/$BACKUP"'
docker compose cp "postgres:/tmp/$nome" "$arquivo"
$hashLocal = (Get-FileHash -Algorithm SHA256 $arquivo).Hash
if ($hashLocal -ne ($origem -split ' ')[0]) { throw 'Backup divergente.' }
Set-Content "$arquivo.sha256" $hashLocal
Set-Content "$arquivo.commit" $antes
docker run -d --name $teste --network none --rm --tmpfs /var/lib/postgresql/data -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
docker cp $arquivo "${teste}:/tmp/backup.dump"
docker exec $teste sh -ec 'for i in $(seq 1 60); do pg_isready -U postgres -h 127.0.0.1 && exit 0; sleep 1; done; exit 1'
docker exec $teste pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres /tmp/backup.dump
$contagem = 'SELECT (SELECT count(*) FROM "Attendance"),(SELECT count(*) FROM users),(SELECT count(*) FROM "DailyKpi"),(SELECT count(*) FROM dh_search)'
$real = $contagem | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
$copia = $contagem | docker exec -i $teste psql -XAt -v ON_ERROR_STOP=1 -U postgres -d postgres
if ($real -ne $copia) { throw 'Contagens divergentes.' }
docker stop $teste
```

O ensaio acima usa um container novo sem rede nem montagem do banco original. O tmpfs precisa comportar a restauração inteira. Para base grande, planeje armazenamento isolado suficiente. Se o ensaio falhar, não prossiga. O arquivo externo verificado é o backup de referência. Proteja também a cópia temporária deixada em /tmp do container.

## 3. Construção e autorização de uma única migration

```powershell
git merge --ff-only v3.3.4
docker compose config -q
if ((docker compose ps -q postgres) -ne $pg) { throw 'Projeto ou banco mudou.' }
docker compose --progress plain build frontend
docker compose --progress plain build backend
docker compose run --rm --no-deps backend npx prisma generate
docker compose run --rm --no-deps backend npm run db:check
Conferir-Historico 21
$pastas = @(Get-ChildItem backend/prisma/migrations -Directory)
if ($pastas.Count -ne 22 -or $nova -notin $pastas.Name) { throw 'Conjunto de migrations inesperado.' }
$PSNativeCommandUseErrorActionPreference = $false
try {
    $estado = docker compose run --rm --no-deps backend npx prisma migrate status 2>&1 | Out-String
    $codigo = $LASTEXITCODE
} finally { $PSNativeCommandUseErrorActionPreference = $true }
Write-Host $estado
if ($codigo -ne 1 -or $estado -notmatch "not yet been applied:\s+$nova\s" -or $estado -match 'failed|diverged|P[0-9]{4}') { throw 'Confirme que apenas a migration cadastral está pendente.' }
```

Confira visualmente o status e o SQL. Se o build apresentar erro de npm, rede, certificado ou APK, preserve os logs, resolva o acesso ao registro oficial e repita separadamente. Não aplique a migration com imagens incompletas. O próximo bloco modifica o schema.

```powershell
docker compose run --rm --no-deps backend npm run db:deploy
Conferir-Historico 22
docker compose run --rm --no-deps backend npx prisma migrate status
docker compose up -d --no-deps --force-recreate --renew-anon-volumes backend frontend
docker compose ps
docker compose logs --tail 50 backend frontend
docker compose exec -T backend npx prisma migrate status
docker compose exec -T backend npm run db:check
docker compose exec -T frontend node -p "require('./package.json').version"
if ((docker compose ps -q postgres) -ne $pg) { throw 'Confira o banco antes de liberar o acesso.' }
```

Aguarde o predev do backend concluir prisma generate e o frontend ficar disponível. O parâmetro de renovação atinge somente as dependências anônimas dos serviços indicados. Espere 22 migrations aplicadas e rodapé 3.3.4. Confira login, KPIs, busca e leitura de finalizados antes de liberar escritas. Não use clientes reais para testes.

## Retorno opcional do código

Somente se o candidato precisar ser retirado. Preserve as gravações novas, feche as abas e reavalie rascunhos e vínculos criados na versão nova. O cliente anterior não entende snapshots e consulta o provedor diretamente. Mantenha as escritas suspensas até revisar essa incompatibilidade. O schema aditivo permanece. Não restaure um dump sobre gravações posteriores.

```powershell
if (git status --porcelain) { throw 'Preserve as alterações locais.' }
docker compose stop frontend backend
git switch --detach $antes
docker compose --progress plain build backend
docker compose --progress plain build frontend
docker compose up -d --no-deps --force-recreate --renew-anon-volumes backend frontend
```

Para sair do modo destacado após corrigir o problema, use git switch main e reconstrua os dois serviços. Este guia foi revisado em Linux e exige homologação em PowerShell e Docker Desktop.
