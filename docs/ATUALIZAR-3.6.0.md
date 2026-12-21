# Atualizar da 3.5.7 para a 3.6.0

Este procedimento é para a janela de manutenção da instalação existente, depois de autorizar a implantação. Não inicie um segundo projeto Compose na worktree nem copie segredos para ela. O código da candidata deve estar disponível no caminho de implantação autorizado. Confira se há correções posteriores à base e reconcilie-as antes do corte.

## Antes de trocar imagens

1. Confira `git status --short --branch`, `git log -1 --oneline`, `docker compose ls`, `docker compose ps`, `docker compose images` e `Get-PSDrive C,K`. Registre os IDs das imagens e o commit estável em local privado. Garanta espaço para as imagens nova e anterior, a cópia e a restauração de teste. Confira o nome do volume com `docker inspect (docker compose ps -q postgres) --format '{{range .Mounts}}{{println .Name .Destination}}{{end}}'`.
2. Preserve o nome de projeto, os arquivos Compose, o override de produção, o relatório opcional, a PKI e os arquivos privados do Caddy. Preserve o cofre e as credenciais da aplicação, da criptografia, de migrações e de backup. Evite imprimir o ambiente resolvido. Confira `docker compose config -q` com a mesma seleção de arquivos usada pelo servidor.
3. Encerre as edições em todos os navegadores e confira se há rascunhos recuperáveis. Suspenda gravações de frontend/backend durante o corte. Não pare nem recrie o banco. Use o [procedimento de cópia protegida da 3.5.7](OPERACAO-3.5.7.md) com o perfil privado já configurado. Confira manifesto, integridade e ensaie a restauração em PostgreSQL isolado. Compare totais, histórico, permissões e a última migration registrada. Se a cópia não for verificável, mantenha a 3.5.7 e interrompa.
4. Preserve uma referência local às imagens anteriores pelo ID. Use o perfil de produção já instalado com Nginx. Confira se o backend usa o papel de aplicação e se a conta separada de migração está disponível ao script no processo de manutenção. Não execute roles.sql em uma instalação existente.

## Migração e subida

Mantendo o diretório, projeto e arquivos Compose corretos, use PowerShell 7.4 ou posterior. O migrador deve executar a imagem **nova**. Se os arquivos de implantação fixam tags de imagem, ajuste somente as de frontend e backend e confirme os IDs antes de migrar.

~~~powershell
docker compose config -q
docker compose build backend frontend
./scripts/migrate.ps1 deploy
./scripts/migrate.ps1 status
docker compose up -d --no-build --no-deps --wait backend frontend
docker compose ps
~~~

Após cada comando confira o resultado antes de prosseguir. A única migration adicional esperada partindo da 3.5.7 é `20261221000100_automation_studio`. Ela adiciona `Attendance.clientName` e `Attendance.automationMeta` anuláveis e a tabela `AutomationStudio`, com proprietário único, configuração JSONB, revisão e data de atualização. O migrador existente concede leitura, inserção e atualização à aplicação. A conta de backup depende dos privilégios padrão já estabelecidos. A busca agrega o nome na consulta, sem reindexar registros históricos ou alterar os filtros de descrição.

Confira o [HTTPS local](HTTPS-LOCAL.md). Preserve Caddy na 5173, o upstream em loopback e o isolamento das demais portas. Execute `./scripts/check-https.ps1 -Address $ipPrivado -RootCertificate $raizPublica` com o endereço privado e a raiz efetivos. Valide `https://localhost:5173` e o IP pela rede autorizada. Não contorne o TLS.

## Aceite e retorno

- Confirme versão no rodapé e nos dois pacotes, login, sessão em dois navegadores, histórico de uma ligação e de um ticket, indicadores, busca pelo nome, editor, Hub, autosave, recuperação, variáveis, finalização, clipboard e saída. Confira consultas externas, NF-e e situação dos backups. Teste o exemplo opcional apenas em dados de homologação.
- Se houver falha, suspenda os clientes da candidata, preserve os rascunhos e faça outra cópia validada dos dados posteriores ao corte. Reponha código, imagens e configuração identificados no inventário, sem remover a tabela ou as colunas novas. Suba apenas backend e frontend pelos IDs da versão anterior. Verifique novamente as permissões, HTTPS e a integridade dos dados.
- A 3.5.7 ignora os novos vínculos e snapshots. Não edite nela registros que já tenham metadados da 3.6.0, pois a edição antiga pode deixar intervalos inconsistentes. Em caso de divergência, restaure em volume separado e reconcilie os registros novos antes de trocar a conexão. Nunca aplique reset, db push ou remoção de volume como rollback.

## Homologação reproduzível

Use o ambiente descartável da CI com Node 24, PostgreSQL 16, Prisma 5.22, Chromium e Firefox. Aponte DATABASE_URL exclusivamente para deskhub_test em 127.0.0.1, com credenciais efêmeras. O frontend executa lint, testes e build. No backend, valide o schema, gere o cliente e aplique as migrations antes de rodar `sh ../scripts/ci-tests.sh`. Para capturas do cenário sintético, aponte EVIDENCE para uma pasta vazia e privada no ambiente de teste. Os testes nunca devem usar a URL operacional.
