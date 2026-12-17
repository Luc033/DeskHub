# 🚀 DeskHub Pro

![Version](https://img.shields.io/badge/version-3.2.0-emerald.svg)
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

## DeskHub 3.2.0

A versão do produto vem de `frontend/package.json` e aparece no rodapé das páginas autenticadas. Consulte o [changelog](CHANGELOG.md) e o [relatório de validação](RELEASE-3.2.0.md).

### KPIs

Em **Configurações → KPI**, cada pessoa pode ajustar as metas diárias de ligações e tickets, o percentual de atendimento e a pausa máxima. Os padrões são 25 ligações, 3 tickets, 94% e 2h30. As metas atuais também são usadas para comparar períodos anteriores. Os valores realizados permanecem inalterados.

As semanas começam na segunda-feira e incluem apenas dias do mês selecionado. O painel conta ligações e tickets pela abertura em São Paulo, inclusive em andamento. A taxa agregada usa os totais de atendidas e perdidas. As pausas são somadas em minutos. O calendário local inclui feriados nacionais fixos, 20 de novembro a partir de 2024 e Sexta-feira Santa. Feriados municipais e pontos facultativos ficam fora do cálculo.

### Atendimentos

Os rascunhos v2 ficam no navegador por usuário e podem ser recuperados após o login. Escape adia a decisão. Descartar remove a revisão pendente da conta atual. As chaves globais legadas permanecem intactas e sem atribuição automática, pois não identificam o proprietário. O armazenamento local é uma medida de recuperação, não uma forma de criptografia. Limpar os dados do navegador pode remover revisões ainda não sincronizadas.

Nos dois campos, use os menus ou digite `/` ou `|` para mensagens, `:` para emojis, `<` para rotas e `&` para links. Use as setas e Enter ou Tab para inserir. Escape fecha a lista. Ctrl+Z desfaz e Ctrl+Y ou Ctrl+Shift+Z refaz. Limpar restaura o modelo do tipo atual ou esvazia as anotações.

A tratativa mostra negrito, itálico, código, listas e links no próprio editor. Posicione o cursor no trecho para editar os marcadores. Clique em um link para alterá-lo, removê-lo ou testar HTTP e HTTPS. Imagens são representadas por um indicador local. Anotações permanecem em texto puro. Finalizar grava todos os campos e copia apenas a tratativa bruta.

### Atualização e testes

Use PostgreSQL com as migrations versionadas. Em uma instalação já gerenciada pelo Prisma, revise `npx prisma migrate status` no diretório `backend`, faça backup e aplique `npx prisma migrate deploy` antes de executar a API. Bancos inicializados por db push ou com migrations interrompidas precisam de conferência do histórico antes do deploy. Não marque uma migration como aplicada sem verificar seu efeito.

No Docker, atualizar somente o frontend não cria a tabela de metas. Na raiz do projeto, confira o histórico com `docker compose exec backend npx prisma migrate status`. Se houver apenas migrations pendentes conhecidas e o backup estiver pronto, execute os comandos abaixo. Se o Prisma indicar histórico divergente ou falha anterior, investigue antes de prosseguir.

```sh
docker compose exec backend npx prisma migrate deploy
docker compose exec backend npx prisma generate
docker compose restart backend
```

O servidor de desenvolvimento regenera o cliente Prisma ao iniciar para atualizar volumes antigos. A aplicação das migrations continua explícita. Em Configurações → KPI, clique em **Tentar novamente** após a API reiniciar.

Para reproduzir a suíte, use Node 22 ou superior, Chromium e um banco PostgreSQL local dedicado chamado `deskhub_test`. Aponte `DATABASE_URL` para esse banco em `127.0.0.1` e defina `CHROME_BIN` caso o Chromium esteja fora de `/usr/bin/chromium`. Defina `FIREFOX_BIN` com o caminho do executável para incluir o segundo navegador.

```bash
(cd frontend && npm ci && npm run lint && npm test && npm run build)
(cd backend && npm ci && npx prisma generate && npx prisma migrate deploy && npm test)
```

A suíte usa contas efêmeras, uma API em porta local aleatória e o build do frontend. A BrasilAPI e os itens dos menus são simulados. Não use banco de produção, backups pessoais ou chaves reais.
