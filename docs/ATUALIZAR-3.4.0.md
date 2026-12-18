# Atualização protegida de 3.3.4 para 3.4.0

**Origem obrigatória v3.3.4 com 22 migrations aplicadas.** Testar primeiro em uma cópia isolada. O [script](../scripts/Atualizar-DeskHub-3.4.0.ps1) valida a tag remota e recusa uma origem inesperada. A homologação não requer migrar a instalação em uso.

## Preparação no Windows

PowerShell 7.4 ou superior, Git, Docker Desktop, PostgreSQL 16, projeto no caminho original e mesmo .env. Salve atendimentos, feche as abas e suspenda integrações que gravam dados. Guarde cópias protegidas do .env e das chaves atuais. Confira RAM para restaurar o banco inteiro em tmpfs e espaço em disco no Docker e no Windows. Reserve uma janela sem gravações.

Depois da publicação, salve o script do pacote aprovado em Downloads e compare seu SHA-256 com SHA256SUMS. Revise o arquivo antes de desbloqueá-lo. Os blocos a seguir usam a mesma janela.

```powershell
Set-Location 'K:\Projetos\DeskHub'
git status
docker compose ps
$script = Join-Path $HOME 'Downloads\Atualizar-DeskHub-3.4.0.ps1'
Get-FileHash $script -Algorithm SHA256
```

```powershell
Unblock-File -LiteralPath $script
& $script -SomenteDiagnostico
```

A origem precisa ser main limpa na 3.3.4 ou com apenas documentação posterior. Confira 22 migrations concluídas, nomes e checksums válidos. Tentativas revertidas são contadas separadamente. Se o código e o banco já estiverem na 3.4.0, o script verifica as 23 e retorna. Em divergência, pare para diagnóstico.

```powershell
& $script
```

1. A primeira confirmação pausa frontend e backend. O script usa pg_dump -Fc, pg_restore -l, cópia binária com docker compose cp e comparação SHA-256. Guarde o dump, hash e commit em $HOME\DeskHub-Backups com acesso restrito. Proteja a cópia temporária no container. A restauração ocorre em outro PostgreSQL, sem rede, e compara seis contagens. Só prossiga com restauração aprovada.
2. O script avança por fast-forward até a tag, verifica a única alteração SQL e constrói primeiro backend e depois frontend com progresso detalhado. Se o build travar ou falhar, registre o último passo e investigue acesso ao npm, Alpine, certificados, espaço e exportação do Docker. Interrompa antes do deploy. Não remova volumes ou caches como atalho.
3. O Prisma deve listar somente 20261218000200_emoji_catalog pendente. Confira o SQL antes do segundo SIM. O script executa npm run db:deploy, verifica o histórico e recria somente os serviços da aplicação. As dependências não mudaram. O entrypoint do frontend compara o manifesto com o arquivo de controle. Não renove volumes de dados.
4. Aguarde a geração do Prisma Client. Verifique novamente se o serviço ainda estiver inicializando.

```powershell
git log -1 --oneline
docker compose ps
docker compose logs --tail 50 backend frontend
docker compose exec -T backend npm run db:check
docker compose exec -T backend npx prisma migrate status
docker compose exec -T frontend node -p "require('./package.json').version"
```

Confira versão 3.4.0, login, Hub, seletores, busca, KPIs, finalizados e cadastro CNPJ antes de reabrir as gravações. O PostgreSQL e o NF-e Analyzer devem continuar nos containers originais.

## Falhas e retorno

Se os serviços pararem antes do avanço do Git e nada tiver mudado, use `docker compose start backend frontend`. Se o código avançou e o banco ainda tem 22 migrations, mantenha o acesso suspenso. Confira o arquivo .commit do backup correspondente, a árvore limpa e a ausência de tentativa incompleta. Para voltar apenas ao código anterior antes do deploy, execute em janela de manutenção:

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$arquivo = Read-Host 'Caminho completo do dump verificado desta atualização'
$origem = (Get-Content -Raw "$arquivo.commit").Trim()
if ((git status --porcelain) -or (Get-FileHash $arquivo).Hash -ne (Get-Content -Raw "$arquivo.sha256").Trim()) { throw 'Revise a árvore e o backup.' }
git merge-base --is-ancestor v3.3.4 $origem
git diff --exit-code v3.3.4 $origem -- frontend backend docker-compose.yml
$sql = 'SELECT count(*) FROM "_prisma_migrations" WHERE rolled_back_at IS NULL AND (finished_at IS NULL OR migration_name = ''20261218000200_emoji_catalog'')'
$bloqueios = $sql | docker compose exec -T postgres sh -ec 'psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
if ($bloqueios -ne '0') { throw 'Retorno bloqueado. Revisar a migration e os dados novos.' }
docker compose stop frontend backend
git switch --detach $origem
docker compose --progress plain build backend
docker compose --progress plain build frontend
docker compose up -d --no-deps --force-recreate backend frontend
```

O retorno destacado não move main. Após deploy ou gravações novas, **bloqueie o retorno automático**. A versão antiga pode exibir arquivados e excluir preferências. Preserve um novo backup, investigue em uma cópia e priorize correção progressiva. Não reverta o SQL, não restaure sobre o banco ativo, não edite _prisma_migrations e não use reset, down -v ou prune de volumes. O guia não foi executado em Windows ou nos containers do responsável.
