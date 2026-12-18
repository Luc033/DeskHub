# DeskHub 3.5.5 — Segurança e recuperação

A versão 3.5.5 reforça a segurança das sessões e dos backups e melhora a leitura dos atendimentos.

## Atendimentos

- Ligações e Tickets mantêm a mesma largura ao alternar as abas, inclusive quando a lista está vazia.
- Os cards diários e da Deep Search exibem a numeração diária. O ID interno pode ser copiado no rodapé do modal, em atendimentos em andamento ou finalizados. Os filtros por ID continuam disponíveis.

## Acesso privado

O [guia de HTTPS local](docs/HTTPS-LOCAL.md) explica o uso de Caddy com uma autoridade certificadora privada e a porta 5173 no servidor e na rede local. Instale somente a raiz pública nos dispositivos autorizados. A configuração do Windows e as chaves ficam fora do repositório. O Compose básico continua restrito ao loopback.

## O que muda no uso diário

- Entre novamente após atualizar. A sessão dura até nove horas. O servidor verifica a sessão e as permissões atuais a cada operação. Sair encerra a sessão conectada. Alterar ou redefinir a senha invalida todas as sessões da conta.
- Os modelos de tratativa passam a pertencer à conta. Um administrador deve identificar o proprietário antes de importar textos legados. Os rascunhos continuam vinculados ao usuário e à revisão local.
- A criação pública de contas fica desativada. O administrador pode criar contas no painel. A tela de IA permite substituir ou remover chaves sem exibir os valores armazenados.
- A categorização externa precisa de autorização explícita. Sem ela o serviço não envia descrições. Links novos exigem endereços HTTP ou HTTPS válidos.
- O acesso padrão passa a ser local pelo frontend. Configure proxy HTTPS e firewall antes de liberar acesso privado a outros dispositivos.

## Segurança e operação

- O backend usa Node.js 24. Os serviços internos ficam sem portas publicadas por padrão. O frontend de produção usa Nginx.
- Os scripts de backup verificam o catálogo e o SHA-256. A restauração de teste usa uma instância isolada.
- A autenticação continua usando tokens Bearer revogáveis. A migração para cookies HttpOnly permanece pendente de validação.

## Antes de atualizar

Revogue a credencial exposta e substitua qualquer senha fixa que tenha sido usada. Faça um backup novo, verifique o SHA-256 e restaure em uma instância isolada. A nova migration cria AuthSession sem alterar as 24 migrations anteriores. O Prisma Client é gerado no build. A conversão das chaves antigas exige o backup validado e a chave de criptografia guardada à parte.

Leia o [guia de operação](docs/OPERACAO-3.5.5.md), a [matriz de riscos](docs/AUDITORIA-3.5.5.md) e o [relatório histórico](docs/HISTORICO-3.5.5.md). As mudanças não removem dados de versões já publicadas. Não foram criados executores de automação. A [proposta arquitetural](docs/AUTOMACOES-3.5.5.md) descreve a futura integração.
