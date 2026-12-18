# DeskHub 3.5.5 — Segurança e recuperação

Candidata local baseada na 3.5.4, sem publicação. A versão 3.5.2 já foi distribuída e suas notas originais permanecem intactas.

## O que muda no uso diário

- Entre novamente após atualizar. A sessão dura até nove horas. O servidor verifica a sessão e as permissões atuais a cada operação. Sair encerra a sessão conectada. Alterar ou redefinir a senha invalida todas as sessões da conta.
- Os modelos de tratativa passam a pertencer à conta. Um administrador deve identificar o proprietário antes de importar textos legados. Os rascunhos continuam vinculados ao usuário e à revisão local.
- A criação pública de contas fica desativada. O administrador pode criar contas no painel. A tela de IA permite substituir ou remover chaves sem exibir os valores armazenados.
- A categorização externa precisa de autorização explícita. Sem ela o serviço não envia descrições. Links novos exigem endereços HTTP ou HTTPS válidos.
- O acesso padrão passa a ser local pelo frontend. Configure proxy HTTPS e firewall antes de liberar acesso privado a outros dispositivos.

## Antes de atualizar

Revogue a credencial exposta e substitua qualquer senha fixa que tenha sido usada. Faça um backup novo, verifique o SHA-256 e restaure em uma instância isolada. A nova migration cria AuthSession sem alterar as 24 migrations anteriores. O Prisma Client é gerado no build. A conversão das chaves antigas exige o backup validado e a chave de criptografia guardada à parte.

Leia o [guia de operação](docs/OPERACAO-3.5.5.md), a [matriz de riscos](docs/AUDITORIA-3.5.5.md) e o [relatório histórico](docs/HISTORICO-3.5.5.md). As mudanças não removem dados de versões já publicadas. Não foram criados executores de automação. A [proposta arquitetural](docs/AUTOMACOES-3.5.5.md) descreve a futura integração.
