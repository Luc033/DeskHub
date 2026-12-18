# Operação segura no Windows

## Antes da atualização

Execute só após aprovação e em janela de manutenção. Não inicie o projeto de teste no lugar do projeto existente. Abra PowerShell 7 na raiz da instalação original. Registre a versão e o nome do projeto Compose e identifique o volume atual. Mantenha o mesmo projeto, DB_USER, DB_NAME e volume na atualização. Não copie .env para a árvore candidata. Faça backup seguro das chaves e da configuração em cofre separado.

```powershell
git status -sb
git log -1 --oneline
git describe --tags --always
docker compose ls
docker compose ps
docker inspect (docker compose ps -q postgres) --format '{{range .Mounts}}{{println .Name .Destination}}{{end}}'
Get-PSDrive C,K
```

Interrompa se o Docker não responder, o disco estiver próximo de encher, houver trabalho local não preservado ou existir dúvida sobre o volume. Não use limpeza global. Feche as edições após verificar o autosave. Restrinja pelo firewall a exposição herdada e pare os clientes antes do backup. Mantenha o PostgreSQL ativo. Use os scripts novos em uma cópia privada ao lado da instalação, mantendo o diretório scripts na raiz do projeto correto. O script executa Compose a partir do pai desse diretório. Não execute a partir da worktree apontando implicitamente para outro projeto.

A primeira instalação requer preparar a imagem de recuperação antes de parar os clientes. Na raiz da candidata revisada, rode `docker build -t deskhub-postgres:16.16-r1 ./postgres`. Esse passo não inicia nenhum serviço. Preserve o volume na mesma versão principal 16. A imagem mantém o entrypoint oficial e usa o su-exec do Alpine para baixar o privilégio de root para postgres. A preparação também vale para recuperar em outro computador.

## Backup e recuperação

Escolha diretório local fora de qualquer repositório ou sincronização automática, acessível exclusivamente ao operador. Verifique ACL e BitLocker. O dump e o catálogo podem conter dados e chaves antigas em claro. Não anexe a tickets. A retenção padrão é manual. Com -RetainDays positivo só são removidos pares anteriores do padrão do script depois de verificar o novo arquivo. Guarde também um par validado em mídia offline criptografada.

```powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
docker compose stop frontend backend
$file = ./scripts/backup-db.ps1
$meta = Get-Content -Raw -LiteralPath "$file.json" | ConvertFrom-Json
if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $meta.sha256) {throw 'Backup divergente'}
./scripts/restore-db.ps1 -BackupFile $file -Target deskhub_restore_check -ConfirmTarget deskhub_restore_check
```

O dump customizado usa pg_dump -Fc no container, pg_restore -l e comparação SHA-256 entre origem e destino. A versão no manifesto vem do package.json local, registre também a versão efetivamente em execução. A restauração de ensaio exige RAM para o banco e cria nova instância sem rede e sem portas, usa transação única e a encerra após verificar users. Não substitui o banco original. O hash detecta corrupção, não autentica uma cópia adulterada. Não restaure arquivos de origem desconhecida.

Para recuperação após perda da máquina, recupere o par dump/manifesto e a chave correspondente de locais independentes. Em host isolado instale PostgreSQL 16 em volume novo, valide SHA e catálogo e restaure para banco vazio com pg_restore --single-transaction --exit-on-error --no-owner --no-acl. Reconfigure permissões, teste login, vínculos, snapshots, rascunhos disponíveis, KPIs e amostras históricas antes de aprovar a troca. Não aponte a restauração ao banco principal. Em falha, preserve ambos os volumes e retorne à instalação anterior somente com banco e segredos compatíveis.

## Segredos e rotação

- Revogue imediatamente a chave Google exposta. Verifique consumo e permissões. Substitua no painel administrativo só depois da proteção do armazenamento. Remova provedores sem uso e autorize explicitamente chamadas com ALLOW_EXTERNAL_AI=true somente se puder enviar descrições aos provedores. A filtragem de identificadores não garante anonimização.
- Se a senha fixa foi usada, altere-a no perfil autenticado. Use uma senha longa, exclusiva e até 72 bytes. Nunca recrie o administrador. Para instalação vazia use node scripts/create-admin.js no backend, injetando ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD uma vez por processo a partir de um cofre, mínimo de 16 caracteres. Não grave esses valores na imagem ou em argumentos. O script recusa administrador existente. Reset de outro usuário exige administrador autenticado.
- Gere valores independentes no cofre com gerador criptográfico. No PowerShell 7.4 ou superior pode usar `$valor = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))` por segredo. Não imprima nem reutilize a variável. JWT_SECRET deve ter pelo menos 32 caracteres. A troca invalida os tokens existentes. REFRESH_SECRET foi descontinuado. ENCRYPTION_KEY deve ter 64 dígitos hexadecimais. Guarde cópia privada independente do banco. Nunca regenere no boot. Para trocá-la, valide backup com chave anterior, remova explicitamente as três chaves na interface, altere a chave externa, reinicie e recadastre credenciais novas. Mantenha a chave anterior no cofre para os backups históricos. Perdê-la impede recuperar os valores criptografados.
- Para PostgreSQL existente a variável POSTGRES_PASSWORD não troca a senha já gravada. Após backup, com os clientes parados, use psql interativo no serviço postgres e o comando interno `\password` para a conta conectada. Atualize o cofre e DB_PASSWORD antes de reiniciar. Use 32 bytes aleatórios em hexadecimal, seguros na URL. Não altere proprietários ou volumes. A separação de papéis de execução e schema requer ensaio de permissões antes de ser ativada.
- Preencha externamente as variáveis do exemplo sanitizado. Proteja o arquivo com ACL antes de inserir valores. Não execute docker compose config sem -q em dados reais. Em produção mantenha o cadastro fechado. ALLOW_SELF_REGISTRATION=true habilita a API pública, sem conceder privilégios. O painel administrativo usa POST /users.

## Instalação inicial em banco vazio

Crie uma configuração nova, copie apenas os nomes do exemplo e forneça os valores seguros. Na sequência abaixo, em instalação comprovadamente vazia, omita a conversão das configurações legadas e as operações de backup prévio. Use db:check antes da aplicação das migrations. Após a criação do schema, injete as variáveis ADMIN_NAME, ADMIN_EMAIL e ADMIN_PASSWORD somente nesse processo e execute `docker compose run --rm --no-deps -e ADMIN_NAME -e ADMIN_EMAIL -e ADMIN_PASSWORD backend node scripts/create-admin.js`. Remova as variáveis do processo após o uso. Pule esta criação em qualquer atualização da instalação atual.

## Instalação do código aprovado

Prepare a versão aprovada com git fetch e git merge --ff-only da referência revisada na instalação original, somente com árvore limpa. Não use reset para resolver divergências. Não altere o nome do projeto Compose. Docker Compose precisa reconhecer !reset. As imagens do analisador e do PostgreSQL podem ser reutilizadas quando inalteradas. Nesta atualização mudaram o analisador e a base do PostgreSQL. Construa uma vez.

```powershell
$env:COMPOSE_FILE='docker-compose.yml;docker-compose.prod.yml'
docker compose config -q
docker compose build postgres
docker compose build backend
docker compose build frontend
docker compose build nfe-analyzer
docker compose up -d --no-deps --wait postgres
docker compose run --rm --no-deps backend node scripts/check-tratativa.js
docker compose run --rm --no-deps backend ./node_modules/.bin/prisma migrate deploy
docker compose run --rm --no-deps backend ./node_modules/.bin/prisma migrate status
$env:BACKUP_SHA256=$meta.sha256
# Apenas se os modelos globais tiverem proprietario confirmado
# $env:TEMPLATE_OWNER_ID = Read-Host 'UUID do proprietario confirmado'
docker compose run --rm --no-deps -v "${file}:/run/backup.dump:ro" -e BACKUP_SHA256 -e TEMPLATE_OWNER_ID backend node scripts/protect-settings.js
Remove-Item Env:BACKUP_SHA256
docker compose up -d --no-build --wait nfe-analyzer backend frontend
Invoke-RestMethod http://127.0.0.1:5173/api/health
```

O build gera Prisma Client. A imagem final executa Node diretamente e não inclui npm. Pare se o verificador de tratativas retornar erro. Uma migration pendente é esperada antes do deploy. Diante de checksum divergente, falha na conversão ou volume diferente, interrompa e investigue. O conversor exige o dump somente leitura, valida a assinatura de formato e recalcula o SHA-256. A verificação e restauração prévias acima são indispensáveis. Não atribua modelos de origem duvidosa. A operação deixa o legado intacto e não sobrescreve preferências individuais. Revise dados antigos no navegador por conta antes de descartar chaves sem proprietário. Confirme novo login, logout, sessão encerrada, atendimentos, atalhos, KPIs, CNPJ e rascunhos da conta correta antes de liberar uso.

## Acesso privado

O padrão publica só 127.0.0.1:5173. Não exponha Vite. Para rede privada use o frontend estático de produção atrás de proxy HTTPS no Windows com certificado confiável para o nome interno. Vincule o proxy apenas ao IP privado e encaminhe a 127.0.0.1:5173. Limite o firewall a TCP 443 no perfil Privado e à sub-rede autorizada. Sem encaminhamento no roteador. Configure a origem HTTPS exata em CORS_ORIGINS e valide o certificado no outro dispositivo. O Nginx substitui X-Forwarded-For pelo endereço do par, assim um proxy adicional pode agregar os limites de login. Não confie em cabeçalhos externos. O arquivo docker-compose.db-local.yml é opcional para manutenção no loopback, retire-o ao terminar. Não publique diretamente backend ou analisador.
