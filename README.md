# 🚀 DeskHub Pro

![Version](https://img.shields.io/badge/version-3.3.0-emerald.svg)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-43853D?style=flat&logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=flat&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)

O **DeskHub** é uma plataforma multi-tenant de produtividade e gestão de atendimentos projetada para equipes de suporte e operações. Ele centraliza base de conhecimento rápido (mensagens, links, atalhos), registro de tickets/ligações, acompanhamento de KPIs em tempo real e integração com Inteligência Artificial (Google Gemini).

---

## ✨ Principais Funcionalidades

* 🔒 **Autenticação e Multi-tenancy:** Sistema seguro via JWT. Os dados (Hub, Anotações, Atendimentos, KPIs) são isolados por usuário.
* 🛡️ **Controle de Acesso (RBAC):** Níveis de permissão `Admin` e `User`. Apenas administradores gerenciam a equipe, IA e configurações globais.
* ⚡ **Hub Rápido:** Gerencie e copie com 1 clique suas Mensagens Padrão, Atalhos de Diretório, Links Úteis e Emojis.
* 📞 **Gestão de Atendimentos:** Controle de ligações e tickets com recurso de *Auto-save* contra perda de dados.
* 🤖 **Integração com IA (Gemini):** Classificação automática da categoria do atendimento baseada na descrição do problema usando o modelo Gemini 2.5 Flash/Pro.
* 📊 **Dashboard de KPIs:** Gráficos interativos (Recharts) com cruzamento de dados de feriados nacionais, metas de produtividade diárias e controle de pausas.
* 📢 **Quadro de Recados e Alertas:** Sistema de comunicação global para a equipe (Incidentes, Lembretes, Informativos) em tempo real.
* 💾 **Backup Automatizado:** Rotina em background com Docker que realiza *dumps* compactados (`.sql.gz`) do banco de dados diariamente na máquina host.

---

## 🛠️ Tecnologias Utilizadas

**Frontend:**
* [React](https://reactjs.org/) (criado via Vite)
* [Tailwind CSS](https://tailwindcss.com/) (Estilização e Dark Mode)
* [Lucide Icons](https://lucide.dev/) (Iconografia)
* [Recharts](https://recharts.org/) (Gráficos)

**Backend:**
* [Node.js](https://nodejs.org/) & [Express](https://expressjs.com/)
* [Prisma ORM](https://www.prisma.io/) (Modelagem e Migrations)
* [PostgreSQL](https://www.postgresql.org/) (Banco de Dados)
* [Bcryptjs](https://www.npmjs.com/package/bcryptjs) & [JsonWebToken](https://jwt.io/) (Criptografia e Segurança)
* [Helmet](https://helmetjs.github.io/) & [Express Rate Limit](https://www.npmjs.com/package/express-rate-limit) (Proteção de API)

**Infraestrutura:**
* [Docker](https://www.docker.com/) & Docker Compose
* `prodrigestivill/postgres-backup-local` (Imagem para Backup)

---

## ⚙️ Como Executar o Projeto (Deploy Local)

### 1. Pré-requisitos
* Ter o [Docker](https://docs.docker.com/get-docker/) e o [Docker Compose](https://docs.docker.com/compose/install/) instalados na sua máquina.
* Git para clonar o repositório.

### 2. Configuração de Variáveis de Ambiente
Na pasta raiz do projeto e também dentro da pasta `backend`, crie os arquivos `.env` baseados nos arquivos de exemplo:
```bash
cp .env.production.example .env

```

## DeskHub 3.3.0

A versão do produto vem de `frontend/package.json` e aparece no rodapé das páginas autenticadas. Consulte o [changelog](CHANGELOG.md) e o [relatório de validação](RELEASE-3.3.0.md).

### DeskHub Deep Search

Em **Atendimentos**, digite na caixa de pesquisa para consultar o histórico da conta. A busca inicial inclui ligações e tickets de qualquer data e pesquisa somente a tratativa final. Os cartões mostram o número do registro, a abertura no horário de São Paulo, o status, a categoria e um trecho com destaque. **Abrir atendimento** conserva a consulta ao retornar. **Limpar filtros** na lista ou Escape na caixa de pesquisa restaura a lista diária.

Em **Filtros avançados**, escolha o período, o tipo, o status, uma ou mais categorias, CNPJ, razão social e número do ticket. Selecione os campos pesquisados. Descrição e anotações são opcionais. Use vírgula ou Enter para separar expressões obrigatórias ou excluídas. **Aplicar filtros** confirma a seleção. **Cancelar** mantém os filtros anteriores.

| Modo | Regra |
|---|---|
| Inteligente | Aceita termos parciais e prioriza a frase contígua e a cobertura das palavras |
| Frase exata | Procura a sequência completa no mesmo campo |
| Todas as palavras | Exige todos os termos, inclusive em campos diferentes |
| Qualquer palavra | Basta um termo em um dos campos habilitados |

A consulta ignora acentos, caixa e espaços repetidos. A ordenação pode usar relevância, data ou número. O navegador processa a lista já entregue pela API autenticada em um Web Worker, sem enviar consultas a serviços externos. Os resultados são exibidos de 12 em 12. O índice é descartado ao sair da pesquisa. O consumo de memória depende do histórico da conta.

**Excluir todos** fica disponível apenas na lista diária. Antes de confirmar, confira a data, o tipo e os números exibidos. O servidor valida o lote inteiro em uma transação. Uma divergência impede o lote. **Recuperar depois** e Escape mantêm o rascunho na conta atual.

### KPIs

Em **Configurações → KPI**, cada pessoa pode ajustar as metas diárias de ligações e tickets, o percentual de atendimento e a pausa máxima. Os padrões são 25 ligações, 3 tickets, 94% e 2h30. As metas atuais também são usadas para comparar períodos anteriores. Os valores realizados permanecem inalterados.

As semanas começam na segunda-feira e incluem apenas dias do mês selecionado. O painel conta ligações e tickets pela abertura em São Paulo, inclusive em andamento. A taxa agregada usa os totais de atendidas e perdidas. As pausas são somadas em minutos. O calendário local inclui feriados nacionais fixos, 20 de novembro a partir de 2024 e Sexta-feira Santa. Feriados municipais e pontos facultativos ficam fora do cálculo.

### Atendimentos

Os rascunhos v2 ficam no navegador por usuário e podem ser recuperados após o login. Escape adia a decisão. Descartar remove a revisão pendente da conta atual. As chaves globais legadas permanecem intactas e sem atribuição automática, pois não identificam o proprietário. O armazenamento local é uma medida de recuperação, não uma forma de criptografia. Limpar os dados do navegador pode remover revisões ainda não sincronizadas.

Nos dois campos, use os menus ou digite `/` ou `|` para mensagens, `:` para emojis, `<` para rotas e `&` para links. Use as setas e Enter ou Tab para inserir. Escape fecha a lista. Ctrl+Z desfaz e Ctrl+Y ou Ctrl+Shift+Z refaz. Limpar restaura o modelo do tipo atual ou esvazia as anotações.

A tratativa mostra negrito, itálico, código, listas e links no próprio editor. Posicione o cursor no trecho para editar os marcadores. Clique em um link para alterá-lo, removê-lo ou testar HTTP e HTTPS. Imagens são representadas por um indicador local. Anotações permanecem em texto puro. Finalizar grava todos os campos e copia apenas a tratativa bruta.

A taxa aceita ponto ou vírgula e até duas casas decimais. Com 24 horas, os minutos ficam zerados. A página protege alterações pendentes e oferece uma confirmação com os padrões da API.

### Atualização e testes

A passagem da 3.2.1 para a 3.3.0 não adiciona migrations nem pacotes. Com a instalação Compose já ativa, na raiz do repositório e com a main limpa, execute cada comando após o sucesso do anterior.

```powershell
git pull --ff-only origin main
docker compose up -d --no-deps --force-recreate backend frontend
docker compose exec backend npx prisma migrate status
docker compose ps
```

O Compose deste projeto monta os fontes locais. Aguarde a geração do Prisma Client e a atualização de dependências do Vite. O PostgreSQL e seus volumes permanecem ativos.

#### Histórico de compatibilidade da 3.2.1

A 3.2.1 recupera a migration histórica `20260612120000_add_user_tratativa_preferences`. O arquivo original possui 137 bytes, LF e SHA-256 `d31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1`. Os dois campos opcionais de texto em `users` são preservados. Antes de atualizar, confirme o backup e suspenda gravações concorrentes.

Para um banco **já atualizado**, use a raiz do projeto com o PostgreSQL ativo. Confira se o Git está na main e se há alterações locais. Se recuperou o SQL manualmente e ele aparece como arquivo não rastreado, confira o hash e guarde o arquivo fora do repositório antes do pull. Preserve quaisquer alterações locais.

```powershell
git pull --ff-only origin main
docker compose run --rm --no-deps backend npm run db:check
docker compose run --rm --no-deps backend npx prisma migrate status
```

Só prossiga se o resultado for `APPLIED`, o histórico estiver em dia e os comandos anteriores tiverem sido concluídos com sucesso. O Compose monta os fontes atuais. A atualização abaixo recria apenas a aplicação, preserva o volume do PostgreSQL e regenera o cliente Prisma no início do backend.

```powershell
docker compose build frontend
docker compose up -d --no-deps --force-recreate --renew-anon-volumes backend frontend
docker compose exec backend npm run db:check
docker compose exec backend npx prisma migrate status
docker compose ps
```

#### Instalação nova ou migrations pendentes

Com o PostgreSQL disponível e a imagem do backend construída, use `docker compose run --rm --no-deps backend npm run db:deploy`. O comando executa a verificação de tratativas antes de chamar o Prisma. O uso direto de `prisma migrate deploy` pula essa verificação. Em instalações existentes, confira antes o histórico completo e o backup.

| Resultado de db:check | Procedimento |
|---|---|
| APPLIED | Checksum e colunas conferidos. Não reaplicar a migration histórica. |
| PENDING | Não há colunas nem registro ativo dessa migration. Revise as demais pendências antes do deploy. |
| REVIEW_BASELINE | As duas colunas TEXT opcionais existem sem registro ativo. O deploy fica bloqueado para prevenir duplicidade. |
| NO_BASELINE, HISTORY_CONFLICT, SCHEMA_CONFLICT ou CHECKSUM_CONFLICT | Interrompa. Verifique o banco de destino, as colunas, o arquivo original e o histórico completo. Não force a reconciliação. |

Somente em `REVIEW_BASELINE`, após comprovar a equivalência integral do SQL, a validade das migrations anteriores e a existência do backup, o responsável pelo banco pode registrar a execução prévia usando o Prisma. Não execute esta etapa se a migration já estiver registrada.

```powershell
docker compose run --rm --no-deps backend npx prisma migrate resolve --applied 20260612120000_add_user_tratativa_preferences
docker compose run --rm --no-deps backend npm run db:check
```

Confira `APPLIED` antes de considerar outras migrations. Não edite a tabela de histórico, não redefina o banco e não remova volumes de dados.

Para reproduzir a suíte, use Node 22 ou superior, Chromium e um banco PostgreSQL local dedicado chamado `deskhub_test`. Aponte `DATABASE_URL` para esse banco em `127.0.0.1` e defina `CHROME_BIN` caso o Chromium esteja fora de `/usr/bin/chromium`. Defina `FIREFOX_BIN` com o caminho do executável para incluir o segundo navegador.

```bash
(cd frontend && npm ci && npm run lint && npm test && npm run build)
(cd backend && npm ci && npx prisma generate && npm run db:deploy && npm test)
```

A suíte usa contas efêmeras, uma API em porta local aleatória e o build do frontend. A BrasilAPI e os itens dos menus são simulados. Não use banco de produção, backups pessoais ou chaves reais.
