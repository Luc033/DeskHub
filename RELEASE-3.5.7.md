# DeskHub 3.5.7 — Segurança operacional e recuperação

## O que mudou

- O DeskHub serve a fonte Inter localmente e dispensa o acesso ao Google Fonts no Firefox e nos demais navegadores.
- O painel de segurança mostra a última atividade aproximada das sessões, identifica melhor os navegadores e permite filtrar falhas nos eventos recentes.
- Rascunhos locais com mais de sete dias recebem um aviso de revisão. Nenhum conteúdo é descartado automaticamente.
- O monitor opcional informa o estado das cópias cifradas, testes de restauração, espaço em disco e certificados HTTPS. O administrador pode consultar o relatório sem expor credenciais ou arquivos de backup ao backend.
- Os testes do navegador usam os executáveis configurados, encerram recursos em caso de falha e têm limites individuais. As imagens base foram fixadas por digest. Prisma e cliente permanecem em 5.22.0.

## Instalação

Valide o backup antes da atualização. A migration aditiva de atividade de sessão mantém os dados existentes. Quem vem da 3.5.6 deve manter os papéis do PostgreSQL, os segredos e o proxy HTTPS na porta 5173. O agendamento de backups é opcional e exige configuração explícita.

Consulte o [guia de operação](docs/OPERACAO-3.5.7.md).
