# Atualização local em PowerShell 7.4 ou posterior

## Preparação na 3.5.5

Use uma janela de manutenção autorizada. Confira git status, docker compose ls, docker compose ps e o volume pelo comando abaixo. Registre o nome real do projeto, os IDs das imagens e a versão antiga. Termine edições ou valide os rascunhos. Preserve a PKI, os arquivos privados do proxy, o .env e ENCRYPTION_KEY em cofre separado. A conta de inicialização permanece administrativa. Não a recrie nem altere o volume.

~~~powershell
docker inspect (docker compose ps -q postgres) --format '{{range .Mounts}}{{println .Name .Destination}}{{end}}'
docker compose stop frontend backend
$file = ./scripts/backup-db.ps1
./scripts/restore-db.ps1 -BackupFile $file -Target deskhub_restore_check -ConfirmTarget deskhub_restore_check
~~~

Esses três últimos passos usam os scripts antigos, antes da separação de papéis. Use apenas pasta com ACL privada. Não use dados reais na suíte. Se não houver cópia validada, interrompa. Ao trocar a versão, preserve o diretório e o projeto Compose. Não execute uma segunda instalação sobre o volume. Para trocar uma instalação mais antiga, primeiro complete a conversão da 3.5.5.

## PostgreSQL dedicado

Use uma cópia privada do ambiente de manutenção. Reserve senhas independentes de 32 bytes aleatórios em hexadecimal geradas em cofre. DB_USER, DB_NAME e DB_PASSWORD administrativos permanecem inalterados. Adicione APP_DB_PASSWORD ao .env privado e injete APP_DB_PASSWORD, BACKUP_DB_PASSWORD e MIGRATION_DB_PASSWORD no processo PowerShell de manutenção a partir do cofre. Não salve as duas últimas no ambiente da aplicação. Não use transcrição de shell. Os valores iniciais do volume não são atualizados automaticamente.

Confira o terceiro arquivo de COMPOSE_FILE. No perfil privado, mantenha o vínculo do proxy e os mounts somente leitura. Remova referências explícitas às imagens antigas do override privado antes de construir a candidata. Não sobrescreva tags de rollback. CORS_ORIGINS deve listar as origens HTTPS exatas na 5173, incluindo o IP real. Use docker compose config -q para evitar imprimir credenciais.

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
docker compose config -q
docker compose build backend
docker compose build frontend
docker compose build nfe-analyzer
# Em banco novo, construa também postgres e inicie apenas postgres.
Get-Content -Raw scripts/inventory.sql | docker compose exec -T postgres sh -ec 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
~~~

Analise o inventário localmente. Pare se houver roles homônimas, objetos desconhecidos, outros clientes dependentes de PUBLIC, RLS, schemas extras ou funções privilegiadas sem revisão. As contas são do cluster. O procedimento foi desenhado para um banco exclusivo. Registre ACLs e proprietários anteriores. Os scripts não tratam instalações compartilhadas. Em banco novo ou existente, execute roles.sql apenas uma vez. Não registre SQL com segredos no servidor. Execute em canal local com logging de parâmetros sensíveis desativado no ambiente de manutenção.

~~~powershell
Get-Content -Raw scripts/roles.sql | docker compose exec -T -e APP_DB_PASSWORD -e MIGRATION_DB_PASSWORD -e BACKUP_DB_PASSWORD postgres sh -ec 'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
./scripts/migrate.ps1 deploy
./scripts/migrate.ps1 status
Get-Content -Raw scripts/grants.sql | docker compose exec -T postgres sh -ec 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Remove-Item Env:MIGRATION_DB_PASSWORD
docker compose up -d --no-build --no-deps --wait nfe-analyzer backend frontend
Invoke-RestMethod https://localhost:5173/api/health
~~~

O novo SQL adiciona o identificador aproximado de cliente a AuthSession e a tabela SecurityEvent para a trilha administrativa. Os 25 arquivos anteriores não mudam. O migrador assume apenas as tabelas previstas e quatro funções do aplicativo, incluindo a manutenção do índice dh_search. O administrador prepara pg_trgm e unaccent. A aplicação tem DML limitado e uso de sequências. Eventos permitem SELECT e INSERT, sem edição pela interface. A conta de backup lê tabelas e sequências, inclusive objetos futuros do migrador. Uma nova tabela de aplicação exige revisão e concessão explícita. Não use db push ou migrate dev no banco de trabalho. A separação de roles não substitui o filtro por proprietário nas rotas. Antes de liberar a instalação valide login, acesso negado entre usuários, gravação, busca, logout, backup e recuperação.

**Rollback.** Interrompa os clientes da candidata. Preserve o volume e uma segunda cópia de qualquer dado criado após o corte. Restaure o Compose, as imagens identificadas e os segredos anteriores pelo cofre. A alteração aditiva permite manter as colunas e tabelas, sem apagar dados. Se precisar voltar às ACLs anteriores, use o inventário e restaure apenas os objetos mapeados com o administrador. Não reative sessões Bearer antigas. Faça rotação do segredo JWT ao retornar. Em caso de divergência restaure com administrador em volume novo isolado, confira o catálogo e reconcilie o intervalo posterior ao backup antes de mudar a conexão. Nunca substitua o banco ativo em um teste.

## Backup e recuperação

Use age oficial com hash conferido. Crie a identidade uma vez em mídia privada, fora dos backups, com age-keygen -o e obtenha o destinatário público com age-keygen -y. A perda da identidade pode tornar os arquivos irrecuperáveis. Proteja também a chave de IA e a PKI separadamente. Injete BACKUP_DB_PASSWORD de um cofre no processo de backup. Use uma pasta nova fora do Git e de serviços de sincronização, com disco criptografado.

~~~powershell
$archive = ./scripts/protected-backup.ps1 -Recipient $publicRecipient -Directory $privateFolder
./scripts/protected-backup.ps1 -Archive $archive -Identity $keyFile -Directory $privateFolder
./scripts/backup-plan.ps1 -Directory $privateFolder -Daily 7 -Weekly 4
~~~

O primeiro comando verifica catálogo e hashes e cifra com age. A recuperação completa exige a segunda etapa. Com -Identity na criação, ambas são feitas juntas. A rotina só restaura em container temporário sem rede. Confira restored no manifesto depois do teste. O manifesto não é uma assinatura. Confirme procedência e preserve hashes fora do dispositivo. O arquivo de bloqueio impede execuções concorrentes na mesma pasta. Falhas mantêm cópias anteriores. A limpeza lógica em finally não assegura eliminação física em SSD nem após desligamento abrupto. O utilitário antigo backup-db.ps1 produz texto recuperável sem criptografia e agora usa deskhub_backup. Prefira o wrapper protegido.

O plano sugere sete diários e quatro semanais por ambiente entre cópias verificadas. Não apaga arquivos. Para agendar opcionalmente no Agendador de Tarefas use a conta Windows autorizada, horário diário configurável, ação pwsh -NoProfile -File com wrapper privado que consulta o cofre e chama protected-backup.ps1 somente com destinatário público. Defina Não iniciar nova instância, use diretório de trabalho correto e habilite histórico de falha. Não passe senha em argumentos. Não foi ativado agendamento. Valide mensalmente com a identidade offline. Copie apenas arquivo age e manifesto para mídia externa autorizada. Não envie para nuvem automaticamente.

## HTTPS e recuperação da rede

Siga [a instalação da raiz e DNS-01](HTTPS-LOCAL.md). Na instalação em uso preserve o proxy e a pasta de dados do Caddy. Para preparar perfil novo execute setup-https.ps1 com -InterfaceAlias, -Address e -OutputDirectory apontando para pasta nova, primeiro com -WhatIf. O script só prepara arquivos. Confira o IP e escolha apenas adaptador físico de rede privada. Instale Caddy oficial conferido por hash. Na conta do operador configure APPDATA para a pasta privada persistente que conterá Caddy/pki. Defina DESKHUB_PROXY_KEY no processo pelo conteúdo de proxy.key, sem imprimir. Use caddy run --config Caddyfile --adapter caddyfile nessa pasta após validar a configuração. Exporte somente a raiz pública em DER. Configure a inicialização no login e autorize no firewall apenas o programa, TCP 5173, IP local, interface, sub-rede e perfil privado. Use lan.yml após os dois arquivos Compose de produção. Não habilite o servidor Vite em paralelo.

Reserve o IP via DHCP. Se mudar, compare Get-NetIPAddress e Get-NetConnectionProfile com o perfil e gere uma prévia em pasta separada. Após aprovação, atualize somente o endereço, sub-rede e bind no Caddyfile ativo, a verificação de IP do script local e CORS_ORIGINS. Não substitua a PKI, chave ou cabeçalho do Nginx. Com o administrador, restrinja a regra existente ao novo IP e sub-rede antes de iniciar o novo listener. Reinicie apenas Caddy e recrie o backend. Confira check-https.ps1 -Address com o IP selecionado e -RootCertificate apontando ao .cer público. O verificador exige confiança normal, SAN correto e a raiz esperada. Compare série e expiração antes e depois da janela de renovação. Não há renovação forçada nem mudança automática no firewall.

Use check-storage.ps1 -BackupDirectory para consultar unidades e docker system df. Os alertas seguem o pior entre GB e percentual. Não confunda armazenamento lógico Docker com espaço físico do host. Nenhuma limpeza é automática.
