# DeskHub 3.3.1 no Windows

Procedimento para uma instalação Compose com o PostgreSQL persistente, na main limpa com base v3.2.1 ou v3.3.0 e 20 migrations reconciliadas. Use o mesmo diretório, projeto Compose e arquivo de ambiente da instalação. Execute um bloco por vez no mesmo PowerShell 7.3 ou posterior, com passagem de argumentos nativos padrão, após a publicação da tag. Se algum comando falhar, pare para investigar. Não apague volumes. Não faça alterações em _prisma_migrations.

## 1. Conferir a versão e preparar a manutenção

Salve os atendimentos em todas as abas e suspenda gravações externas. Confira o remoto Luc033/DeskHub, a versão em uso e a ausência de alterações locais.

```powershell
Set-Location 'K:\Projetos\DeskHub'
$ErrorActionPreference = 'Stop'
function Confirmar-Comando {
    if ($LASTEXITCODE -ne 0) { throw "Comando falhou com código $LASTEXITCODE" }
}
git status --short --branch
git remote -v
git fetch origin main --tags
Confirmar-Comando
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Revise a branch e preserve as alterações locais.' }
$anterior = git rev-parse HEAD
Confirmar-Comando
git log -1 --oneline
git describe --tags --always
git merge-base --is-ancestor fd7d3d7096b1dfbe7d6fb2df7463225d4971e394 HEAD
Confirmar-Comando
git merge-base --is-ancestor HEAD v3.3.1
Confirmar-Comando
git merge-base --is-ancestor v3.3.1 origin/main
Confirmar-Comando
git diff --name-status HEAD v3.3.1 -- backend/prisma/migrations
docker compose ps
Confirmar-Comando
docker compose exec -T postgres sh -ec 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT version();"'
Confirmar-Comando
```

O diff do diretório de migrations deve mostrar somente a adição de `20261217000200_attendance_search/migration.sql`. Confira PostgreSQL 16 e espaço livre para a cópia e os índices. Mantenha o serviço postgres ativo.

## 2. Backup fora do repositório

```powershell
$dir = Join-Path $HOME 'DeskHub-Backups'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$nome = 'DeskHub-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N') + '.dump'
$arquivo = Join-Path $dir $nome
if (Test-Path $arquivo) { throw 'Backup já existente.' }
Set-Content -Path ($arquivo + '.commit') -Value $anterior
docker compose stop frontend backend
Confirmar-Comando
docker compose exec -T -e "BACKUP=$nome" postgres sh -ec 'umask 077; test ! -e "/tmp/$BACKUP"; pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "/tmp/$BACKUP"; test -s "/tmp/$BACKUP"; pg_restore -l "/tmp/$BACKUP" >/dev/null; sha256sum "/tmp/$BACKUP"'
Confirmar-Comando
docker compose cp "postgres:/tmp/$nome" "$arquivo"
Confirmar-Comando
if ((Get-Item $arquivo).Length -le 0) { throw 'Backup vazio.' }
Get-FileHash -Algorithm SHA256 $arquivo
docker run --rm --network none --mount "type=bind,source=$dir,target=/backup,readonly" postgres:16-alpine pg_restore -l "/backup/$nome" | Select-String 'TABLE DATA.*Attendance|TABLE DATA.*users'
Confirmar-Comando
```

Compare os dois SHA-256. A listagem verifica o catálogo. Teste a restauração em uma instância isolada antes de prosseguir. Proteja a cópia local e a cópia temporária no container. Nenhum dump deve entrar no Git.

## 3. Atualização e pré-verificação

```powershell
git merge --ff-only v3.3.1
Confirmar-Comando
docker compose build backend frontend
Confirmar-Comando
docker compose run --rm --no-deps backend npm run db:check
Confirmar-Comando
docker compose run --rm --no-deps backend npx prisma migrate status
$estado = $LASTEXITCODE
$consulta = @'
SELECT count(*) AS total, count(*) FILTER (WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL) AS revisar FROM _prisma_migrations;
SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name IN ('pg_trgm','unaccent');
SELECT has_database_privilege(current_database(),'CREATE'), has_schema_privilege(current_schema(),'CREATE');
'@
$consulta | docker compose exec -T postgres sh -ec 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Confirmar-Comando
Write-Output "Código do status Prisma = $estado"
```

Exija APPLIED para a migration de tratativas, 20 registros sem conflitos, as duas extensões disponíveis e permissões de instalação e criação de índices e trigger. O status pode sair com código 1 pela única pendência `20261217000200_attendance_search`. Interrompa em caso de qualquer outra divergência. Se já houver 21 migrations em dia, pule o deploy. Execute o bloco seguinte **apenas** se a nova migration for a única pendente, após revisar seu SQL. O índice bloqueia escritas durante a carga inicial.

```powershell
docker compose run --rm --no-deps backend npm run db:deploy
Confirmar-Comando
```

## 4. Conferência e retorno ao serviço

```powershell
docker compose run --rm --no-deps backend npx prisma migrate status
Confirmar-Comando
docker compose run --rm --no-deps backend npm run db:check
Confirmar-Comando
docker compose up -d --no-deps --force-recreate --renew-anon-volumes backend frontend
Confirmar-Comando
docker compose ps
docker compose logs --tail 50 backend frontend
docker compose exec -T backend npx prisma migrate status
Confirmar-Comando
docker compose exec -T frontend node -p "require('./package.json').version"
Confirmar-Comando
```

A recriação renova os volumes anônimos de dependências dos dois serviços. O volume nomeado do PostgreSQL fica intacto. O predev do backend executa prisma generate. Aguarde a inicialização, confirme 21 migrations, versão 3.3.1 e login. Uma resposta 401 de /health pode indicar autenticação obrigatória. Confira as metas, a listagem diária, a busca por descrição e a abertura de um atendimento finalizado. Não use registros reais para testar exclusão.

## 5. Retorno de código

Se necessário, mantenha o banco atual e restaure somente o código previamente registrado. Use a mesma sessão ou recupere o hash salvo no arquivo .commit. Com a árvore limpa, sem novas alterações locais e sem outros escritores, execute os comandos abaixo. Se o deploy falhou, examine os logs antes de voltar. Não tente corrigir histórico manualmente.

```powershell
if (git status --porcelain) { throw 'Preserve primeiro o trabalho local.' }
docker compose stop frontend backend
Confirmar-Comando
git switch --detach $anterior
Confirmar-Comando
docker compose build backend frontend
Confirmar-Comando
docker compose up -d --no-deps --force-recreate --renew-anon-volumes backend frontend
Confirmar-Comando
docker compose ps
```

O código anterior usa os campos originais e pode conviver com os índices e trigger. O Prisma da versão antiga pode sinalizar a migration mais recente ausente localmente. Não aplique migrations a partir do checkout antigo. Depois da correção, volte à main com `git switch main` e refaça as verificações. Não restaure um dump por cima da instalação ativa, pois isso pode perder gravações posteriores.
