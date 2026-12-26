# 🚀 DeskHub Pro

![Version](https://img.shields.io/badge/version-3.11.3-emerald.svg)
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
* 💾 **Backup verificado** com pg_dump em formato customizado, SHA-256, catálogo e ensaio de restauração isolada.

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
* PowerShell 7 para backup e recuperação

---

## ⚙️ Como Executar o Projeto (Deploy Local)

### 1. Pré-requisitos
* Ter o [Docker](https://docs.docker.com/get-docker/) e o [Docker Compose](https://docs.docker.com/compose/install/) instalados na sua máquina.
* Git para clonar o repositório.

### 2. Configuração de Variáveis de Ambiente
Na raiz da instalação use os nomes de variáveis do exemplo sanitizado. Nunca publique ou envie os valores. Para iniciar a 3.5.6, siga o [guia de atualização, instalação e recuperação](docs/OPERACAO-3.5.6.md). O Compose básico atende apenas no loopback. Para o perfil privado com Caddy, use [HTTPS na porta 5173 e instalação da raiz](docs/HTTPS-LOCAL.md).

## DeskHub 3.11.3

[Finalização e cópia de atendimentos](CHANGELOG.md)

## DeskHub 3.11.2

[Leitor individual de NF-e e desempenho](RELEASE-3.11.2.md) | [Medições](docs/fiscal/benchmark-leitor.csv)

## DeskHub 3.11.1

[Motor de automações e atualização segura](RELEASE-3.11.1.md) | [Leitor e analisador 3.11.0](docs/3.11-final.md)

## DeskHub 3.9.1

[Simulação e diagnóstico de automações](RELEASE-3.9.1.md)

## DeskHub 3.9.0

[System & Console Experience](RELEASE-3.9.0.md)

Em **Configurações → Sistema → Console inferior**, habilite o conteúdo adicional e selecione **Versículos bíblicos**. Um administrador pode atualizar o acervo ou ativar a aquisição sob demanda. Ambos os recursos começam desativados. Avisos operacionais sempre têm prioridade.

## DeskHub 3.8.1

[Estabilidade do Workspace e automações](RELEASE-3.8.1.md)

## DeskHub 3.8.0

[Workspace e automações](RELEASE-3.8.0.md)

## DeskHub 3.6.1

[Recuperação de rascunhos e barras de edição](docs/RASCUNHOS-3.6.1.md)

[Hub, automações, modal e diagnóstico da 3.6.1](docs/REFINAMENTOS-3.6.1.md)

## DeskHub 3.6.0 • Automações e Hub

[Guia de uso](docs/AUTOMACOES-3.6.0.md) · [Preparação e retorno seguro](docs/ATUALIZAR-3.6.0.md) · [Notas](RELEASE-3.6.0.md) · [Homologação e capturas](docs/VALIDACAO-3.6.0.md)

## DeskHub 3.5.7 • Segurança operacional

Consulte a [validação isolada e o guia de operação da 3.5.7](docs/OPERACAO-3.5.7.md). A atualização requer backup e uma migration aditiva.

## DeskHub 3.5.6 • Segurança e sessões

Leia [as notas da versão](RELEASE-3.5.6.md) e [a preparação do PostgreSQL e do HTTPS](docs/OPERACAO-3.5.6.md) antes de iniciar. O perfil 3.5.5 não basta para autenticar nesta versão.

## DeskHub 3.5.5 • Segurança e recuperação (referência anterior)

Consulte [a política de segurança](SECURITY.md), [as notas da versão](RELEASE-3.5.5.md) e [a auditoria](docs/AUDITORIA-3.5.5.md). A primeira atualização exige backup e uma migration de sessões. A rotação das credenciais expostas é obrigatória. O código de versões anteriores continua disponível no histórico. Use o guia atual para a implantação, inclusive quando vier de uma versão mais antiga.

## DeskHub 3.5.0 • Produtividade e edição

Em **Configurações → Atendimentos**, cadastre até 30 atalhos pessoais de descrição. No atendimento, abra **Atalhos** para ver as três colunas ou use **Alt + D → Num 0–9**. Solte o Alt esquerdo antes do número e conclua em até 2 segundos. Para os outros grupos, use **Shift + Num** ou **Ctrl + Shift + Num** na segunda etapa. Se o navegador focar a barra de endereço, volte ao modal e use **F2** no lugar de Alt + D. O Enter simples nos campos de texto mantém o atendimento aberto. Para finalizar, use **Finalizar** ou Ctrl + Shift + Enter.

O editor de hiperlinks é compartilhado entre Tratativa Final e Anotações Internas. Abra com Ctrl + K ou pela barra de formatação.

[Mapa de teclas](docs/ATALHOS-3.5.0.md) · [Guia de atualização](docs/ATUALIZAR-3.5.0.md) · [Matriz e evidências](RELEASE-3.5.0.md)

## DeskHub 3.4.0 • Hub de Emojis Inteligente

O Hub reúne os emojis pessoais e 20 padrões com 47 símbolos locais. Use Emojis para inserir na Tratativa Final ou digite dois-pontos em qualquer dos editores. O Markdown original continua disponível para cópia.

[Catálogo e API](docs/EMOJIS-3.4.0.md) · [Auditoria](RELEASE-3.4.0.md) · [Atualização a partir da 3.3.4](docs/ATUALIZAR-3.4.0.md)

## DeskHub 3.3.4

A versão do produto vem de `frontend/package.json` e aparece no rodapé das páginas autenticadas. Consulte o [changelog](CHANGELOG.md) e o [relatório de validação](RELEASE-3.3.4.md).

Ao abrir um atendimento finalizado pela lista diária ou pela busca, você vê os mesmos campos e painéis em modo somente leitura. É possível alternar entre prévia e Markdown bruto. **Copiar e fechar** copia a tratativa original.

### Formatação e cadastro

Use Ctrl+B, Ctrl+I, Ctrl+K e Ctrl+Shift+3/8/7 para negrito, itálico, link, título, lista simples e lista numerada. Os dois editores também oferecem código e 20 ícones. Enter continua a lista, Shift+Enter quebra a linha e Enter num item vazio encerra a lista. O Markdown continua sendo o texto salvo e copiado.

O botão dentro do campo copia o CNPJ formatado. Ao alterar para um CNPJ válido, o DeskHub consulta o cache pessoal pelo backend após 800 ms. Use o botão de informações para abrir os dados armazenados. Uma consulta complementar de um finalizado é identificada separadamente. Confira data e fonte antes de usar as informações.

Leia o [guia para atualizar da 3.3.3](docs/ATUALIZAR-3.3.4.md). A 3.3.4 precisa do backend e de uma migration adicional. O [relatório](RELEASE-3.3.4.md) detalha limites, retenção e verificações externas pendentes.

### DeskHub Deep Search

Em **Atendimentos**, abra a lupa. A consulta cobre o histórico pessoal de ligações e tickets, independentemente da aba e data diárias. Os campos iniciais são tratativa, descrição, razão social, CNPJ e ticket. Anotações são opcionais. Enter antecipa a busca. **Encerrar pesquisa** ou Escape no campo retorna à lista diária. **Limpar filtros** conserva a consulta.

Use **Filtros avançados** para combinar período por abertura ou finalização em São Paulo, tipo, status, categorias atuais ou antigas, CNPJ, empresa, descrição, ticket, número diário, ID interno e termos obrigatórios ou excluídos. Confirme em **Aplicar filtros**. Exemplo de consulta com operador, alternativa e exclusão global — `descricao:"ICMS diferido" OR DIFAL -devolução`.

O **Nº diário** começa em 1 para cada usuário, dia de abertura em São Paulo e tipo de atendimento. A ordem segue o horário de criação, com desempate pelo número interno e pelo UUID. Filtros, ordem e paginação preservam a posição. Uma exclusão fecha a lacuna apenas na sequência afetada.

| Pesquisa | Resultado |
|---|---|
| `diario:3` | Terceira ligação e terceiro ticket de cada dia, quando existentes |
| `interno:3980` ou `atendimento:3980` | Atendimento com o identificador sequencial global 3980 |
| `ticket:0012` | Atendimento com número de ticket 0012 |

| Modo | Regra |
|---|---|
| Inteligente | Aceita termos parciais e prioriza a frase contígua e a cobertura das palavras |
| Frase exata | Procura a sequência completa no mesmo campo |
| Todas as palavras | Exige todos os termos, inclusive em campos diferentes |
| Qualquer palavra | Basta um termo em um dos campos habilitados |

O PostgreSQL pesquisa textos sem distinção de caixa e acentos. Os resultados chegam de 24 em 24, ordenados por relevância ou data. O [relatório](RELEASE-3.3.0.md) explica operadores, paginação e limitações.

**Excluir todos** exige digitar EXCLUIR e só funciona na lista diária. A transação confere o lote inteiro por usuário, data e tipo. **Recuperar depois** e Escape conservam o rascunho. Descartar requer nova confirmação e preserva o registro no servidor.

### KPIs

Em **Configurações → KPI**, cada pessoa pode ajustar as metas diárias de ligações e tickets, o percentual de atendimento e a pausa máxima. Os padrões são 25 ligações, 3 tickets, 94% e 2h30. As metas atuais também são usadas para comparar períodos anteriores. Os valores realizados permanecem inalterados.

As semanas começam na segunda-feira e incluem apenas dias do mês selecionado. O painel conta ligações e tickets pela abertura em São Paulo, inclusive em andamento. A taxa agregada usa os totais de atendidas e perdidas. As pausas são somadas em minutos. O calendário local inclui feriados nacionais fixos, 20 de novembro a partir de 2024 e Sexta-feira Santa. Feriados municipais e pontos facultativos ficam fora do cálculo.

### Atendimentos

Os rascunhos v2 ficam no navegador por usuário e podem ser recuperados após o login. Escape adia a decisão. Descartar remove a revisão pendente da conta atual. As chaves globais legadas permanecem intactas e sem atribuição automática, pois não identificam o proprietário. O armazenamento local é uma medida de recuperação, não uma forma de criptografia. Limpar os dados do navegador pode remover revisões ainda não sincronizadas.

Nos dois campos, use os menus ou digite `/` ou `|` para mensagens, `:` para emojis, `<` para rotas e `&` para links. Use as setas e Enter ou Tab para inserir. Escape fecha a lista. Ctrl+Z desfaz e Ctrl+Y ou Ctrl+Shift+Z refaz. Limpar restaura o modelo do tipo atual ou esvazia as anotações.

A Tratativa Final abre em prévia formatada. Anotações Internas abre em Markdown bruto. Use o botão de olho ou código em cada barra para alternar sem alterar o documento. A prévia reconhece títulos `### ` no início da linha, negrito e itálico em linhas consecutivas, código, listas, links e ícones sólidos Lucide. Uma linha vazia encerra a ênfase. O cursor ou a seleção revela os marcadores para edição. Clique no link para editar, remover ou testar um endereço HTTP ou HTTPS.

O catálogo usa os caminhos como chaves locais. Imagens desconhecidas aparecem com o símbolo Image. A cópia e a finalização preservam o Markdown bruto. Consulte [exemplos, validações e atualização da 3.3.2](RELEASE-3.3.2.md). A atualização apenas do frontend valia para o salto de 3.3.1 até 3.3.3.

A taxa aceita ponto ou vírgula e até duas casas decimais. Com 24 horas, os minutos ficam zerados. A página protege alterações pendentes e oferece uma confirmação com os padrões da API.

### Atualização e testes

A versão 3.3.1 completa o roteiro da 3.3.0. A instalação passa de 20 para 21 migrations e exige pg_trgm e unaccent. Siga o [procedimento PowerShell](docs/ATUALIZAR-3.3.1.md), incluindo backup e pausa de escritas. Preserve o volume do PostgreSQL.

#### Histórico de compatibilidade da 3.2.1

A 3.2.1 recupera a migration histórica `20260612120000_add_user_tratativa_preferences`. O arquivo original possui 137 bytes, LF e SHA-256 `d31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1`. Os dois campos opcionais de texto em `users` são preservados. Antes de atualizar, confirme o backup e suspenda gravações concorrentes.

#### Instalação nova ou migrations pendentes

Com o PostgreSQL disponível e a imagem do backend construída, use `docker compose run --rm --no-deps backend sh -ec 'node scripts/check-tratativa.js && ./node_modules/.bin/prisma migrate deploy'`. O comando executa a verificação de tratativas antes de chamar o Prisma. O uso direto de `prisma migrate deploy` pula essa verificação. Em instalações existentes, confira antes o histórico completo e o backup.

| Resultado de db:check | Procedimento |
|---|---|
| APPLIED | Checksum e colunas conferidos. Não reaplicar a migration histórica. |
| PENDING | Não há colunas nem registro ativo dessa migration. Revise as demais pendências antes do deploy. |
| REVIEW_BASELINE | As duas colunas TEXT opcionais existem sem registro ativo. O deploy fica bloqueado para prevenir duplicidade. |
| NO_BASELINE, HISTORY_CONFLICT, SCHEMA_CONFLICT ou CHECKSUM_CONFLICT | Interrompa. Verifique o banco de destino, as colunas, o arquivo original e o histórico completo. Não force a reconciliação. |

Somente em `REVIEW_BASELINE`, após comprovar a equivalência integral do SQL, a validade das migrations anteriores e a existência do backup, o responsável pelo banco pode registrar a execução prévia usando o Prisma. Não execute esta etapa se a migration já estiver registrada.

```powershell
docker compose run --rm --no-deps backend ./node_modules/.bin/prisma migrate resolve --applied 20260612120000_add_user_tratativa_preferences
docker compose run --rm --no-deps backend node scripts/check-tratativa.js
```

Confira `APPLIED` antes de considerar outras migrations. Não edite a tabela de histórico, não redefina o banco e não remova volumes de dados.

Para reproduzir a suíte, use Node 22 ou superior, Chromium e um banco PostgreSQL local dedicado chamado `deskhub_test`. Aponte `DATABASE_URL` para esse banco em `127.0.0.1` e defina `CHROME_BIN` caso o Chromium esteja fora de `/usr/bin/chromium`. Defina `FIREFOX_BIN` com o caminho do executável para incluir o segundo navegador.

```bash
(cd frontend && npm ci && npm run lint && npm test && npm run build)
(cd backend && npm ci && npx prisma generate && npm run db:deploy && node --test --test-concurrency=1 tests/*.test.js)
```

A suíte usa contas efêmeras, uma API em porta local aleatória e o build do frontend. A BrasilAPI e os itens dos menus são simulados. Não use banco de produção, backups pessoais ou chaves reais.
