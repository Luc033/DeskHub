# DeskHub 3.9.0 — System & Console Experience

## Novidades
- Configurações de Sistema organizadas em Geral, IA Multi-Provider, Console inferior e Usuários, com carregamento sob demanda e proteção de alterações pendentes.
- Console com versículos opcionais, prioridade dos avisos operacionais, histórico individual, acervo compartilhado no PostgreSQL e controle de repetição.
- Filtro Livro específico com os 66 livros via Bible API. A aquisição e a seleção local respeitam a mesma escolha.
- Simulador de automações usa o campo do cenário quando a confirmação opcional fica vazia e exibe a tratativa resolvida uma única vez.

## Atualização
Faça um backup antes de aplicar a migration aditiva `20261222000100_system_console`. Confira as permissões do banco e atualize backend e frontend juntos. O HTTPS permanece na porta 5173.

## Escopo e auditoria

Na base, o shell React/Vite controla a navegação por estado, carrega Configurações sob demanda e consulta avisos a cada minuto. O rodízio de avisos continua em seis segundos. A tela antiga consultava IA e usuários ao abrir qualquer seção administrativa. A nova navegação usa `?sistema=geral|ia|console|usuarios`, guarda alterações com o diálogo existente e desmonta a aba inativa.

- **Geral** fica vazio. O endpoint global de ordenação existe, mas a auditoria não encontrou um consumidor de `sortAlpha` na aplicação. Tratativas são pessoais.
- **IA Multi-Provider** conserva os modelos, o prompt e a sequência Gemini, OpenAI, Groq. As chaves continuam cifradas no servidor. A interface usa o marcador existente e só envia campos alterados. Remover requer uma ação explícita e salvamento. O estado de classificação reflete as chamadas reais no processo atual, por cinco minutos, até a próxima alteração da configuração. Sem teste ativo de credenciais.
- **Console inferior** permite preferências individuais a todas as contas. Administração do acervo e política externa exigem o papel admin. O painel de acervo mostra inclusive referências inativas. Os indicadores contam somente registros ativos na tradução e nos livros configurados.
- **Usuários** tem busca, páginas de dez, cadastro, redefinição e exclusão por modal. A rota pública mantém o papel comum. A rota administrativa aceita os dois papéis existentes. Exclusões verificam a identidade do administrador sob bloqueio das linhas de administradores e proíbem autoexclusão.

O frontend reaproveita os tokens de `.dh`, Radix Select, Lucide, PanelDialog, PasswordInput, InlineAlert, SkeletonList, LoadingIndicator, useRemoteList e o cliente interno autenticado. O backend usa Express, Prisma, PostgreSQL, Zod e HTTPS do Node. Sem dependência adicional, seed ou serviço novo.

## Seleção e aquisição

O servidor guarda a edição em BibleTranslation e os textos em BibleVerse. A chave única combina edição, livro canônico, capítulo e número. Conflitos de texto preservam a primeira cópia. ConsolePreference contém o intervalo e a reserva da vez. A confirmação, após 400 ms de visibilidade, atualiza BibleHistory uma vez por token. O histórico usa uma linha por par usuário e versículo. A busca de inéditos começa em uma posição aleatória do índice e volta ao início uma vez. Na repetição, o sorteio fica entre os doze elegíveis mais antigos.

Web Locks e BroadcastChannel coordenam abas visíveis da mesma origem. O banco serializa reservas concorrentes da mesma conta. Sem essas APIs, a proteção de persistência permanece, mas pode haver consultas internas adicionais. A aquisição usa uma promessa compartilhada no processo e uma reserva temporária em BibleControl para as demais instâncias. Não há conexão transacional aguardando o provedor. O intervalo é contado entre inícios de chamadas. Um segundo provedor só cabe se houver tempo e orçamento.

O padrão é uma consulta por vez, até duas tentativas em 12 segundos, 5 segundos por tentativa, intervalo de 5 segundos e 100 consultas por dia UTC. Após três falhas, suspensão inicial de cinco minutos com recuo até uma hora. HTTP 429 respeita Retry-After. Respostas JSON de até 16 KiB, uma referência por consulta. As durações usam uma janela de 100 amostras por provedor. A taxa local exclui leituras repetidas da mesma reserva. A expansão opcional requer demanda e no máximo dois inéditos restantes. Não há varredura de livros.

## Fontes e créditos

As verificações de dezembro de 2026 abrangeram os metadados, os termos públicos e consultas pontuais. Em caso de mudança de edição ou licença, suspenda a fonte até nova verificação.

- [Bible API](https://bible-api.com/) aceita uso moderado e proíbe baixar a Bíblia inteira pela API. Usamos o endpoint aleatório. A [Bíblia Livre](https://github.com/blivre/BibliaLivre#como-dar-cr%C3%A9dito-%C3%A0-b%C3%ADblia-livre), Textus Receptus de fevereiro de 2018, é de Diego Santos, Mario Sérgio e Marco Teles, sob [CC BY 3.0 Brasil](https://creativecommons.org/licenses/by/3.0/br/). A sigla BLIVRE aparece na barra e os créditos no conteúdo expandido.
- [Midvash](https://api.midvash.com/pt-br) informa [outra licença para Almeida Livre](https://api.midvash.com/v1/versions/almeida-livre). Essa combinação está bloqueada. A alternativa comum aos dois adaptadores é a [Bíblia Portuguesa Mundial](https://api.midvash.com/v1/versions/bpm), identificada como domínio público. Midvash atende por referência numa amostra de livros e capítulos. Cada resposta precisa corresponder à tradução e à atribuição previstas. Não há troca silenciosa.

## Atualização após homologação

1. Verifique a versão instalada e preserve eventuais configurações locais.
2. Confira o estado das migrations com `./scripts/migrate.ps1 -Operation status`, as funções de acesso e a extensão pg_trgm já instalada pela migration de busca. Use o ambiente e as credenciais de migração da instalação. Prepare a imagem candidata antes de aplicar o SQL.
3. Na raiz do projeto, execute `./scripts/protected-backup.ps1 -Recipient <destinatário-age>` com PowerShell 7.4 ou superior. Use uma pasta de saída externa ao repositório e mantenha a identidade de recuperação separada. Valide o arquivo e confira a restauração em ambiente separado antes de prosseguir. Preserve segredos, HTTPS e volumes.
4. Com a imagem candidata, execute `./scripts/migrate.ps1 -Operation deploy`. Confira a migration `20261222000100_system_console`, as permissões em `scripts/grants.sql` e o cliente Prisma gerado para o novo schema. Atualize backend e frontend juntos pelo procedimento existente.
5. Valide sessão, abas administrativas, conta comum, avisos e contadores iniciais zero. Habilite fontes somente após revisar termos e limites. Teste uma referência, recarregue e confira o histórico.
6. Para reverter, desative a aquisição e restaure as imagens anteriores. A 3.8.1 não depende das cinco tabelas novas. Mantenha-as e preserve o histórico do Prisma. Uma restauração de dados exige validação separada e reconciliação das gravações posteriores ao backup.

## Mapa dos arquivos

| Área | Alterações |
| --- | --- |
| Shell e Sistema | `frontend/src/App.jsx`, `Settings.jsx`, `automation/Controls.jsx` e o seletor extraído em `shared/components/Choice.jsx`. Os novos arquivos em `features/system` separam navegação, requisições, componentes e estilos. |
| Console | `frontend/src/features/console` reúne ConsoleContent, ConsoleSettings, eventos e CSS. `backend/src/routers/console.js` aplica as permissões nas rotas montadas por `routes.js`. `backend/src/services/bible` reúne providers, acquisition e selection. |
| Administração | AiController, SettingController e AuthController em `backend/src/controllers`. |
| Persistência | `backend/prisma/schema.prisma`, migration de 3.9.0 e `scripts/grants.sql`. |
| Validação | `backend/tests/console390.test.js`, `consoleAccess.test.js`, `console390.browser.cjs` e `console390.bench.cjs`. |
| Versão | Manifestos e lockfiles de frontend e backend, README, CHANGELOG e estas notas. A versão do console vem do manifesto do frontend. |

## Como reproduzir a validação

Use PostgreSQL descartável no loopback com todas as migrations e um banco vazio para cada execução que injeta dados sintéticos. Não use a URL da instalação. Gere o cliente Prisma no backend, faça o build do frontend e execute os comandos abaixo a partir de `backend`.

| Comando | Banco e condições |
| --- | --- |
| `node --test tests/consoleAccess.test.js` | `deskhub_test`. Verifica autorização HTTP, bloqueio de alterações de terceiros, revisão e cadastro administrativo. |
| `node --test tests/console390.test.js` | `console390_test`, com `CONSOLE_QA=1` para incluir a integração. O relógio da seleção recebe instantes simulados. |
| `node tests/console390.bench.cjs` | `bench390_test`. Gera até 50 mil registros sintéticos e consulta o plano de execução. |
| `node tests/console390.browser.cjs` e opção `--firefox` | `ui390_test` e `uiff390_test`, respectivamente. Requer `PW_QA` apontando ao Playwright de QA externo ao produto, `CHROME_BIN` e `FIREFOX_BIN`. O padrão usa uma amostra sintética. `QA_LIVE=1` habilita uma aquisição pontual. |

## Resultados e pendências de homologação

O frontend passou nos 67 testes, lint, verificação de tipos e build. Os cinco testes específicos do backend passaram, incluindo a integração habilitada com `CONSOLE_QA=1`. Foram verificados o acesso por papel, a normalização, os limites de transporte, a suspensão de provedor, a aquisição compartilhada por dez solicitações concorrentes e a confirmação idempotente do histórico.

A regressão geral do backend ainda não passou integralmente. A execução conjunta registrou 27 aprovações, 6 falhas, 5 cancelamentos e 1 teste ignorado. Há resultados por arquivo e por cenário nessa contagem. Foram usadas cópias temporárias dos testes para apontar ao PostgreSQL isolado na porta 55390. Os testes originais permanecem intactos. Nas repetições, ampliamos os prazos de espera e adaptamos o controle do Firefox ao Playwright local.

Passaram em execuções separadas Dinâmicas e Produtividade no Chromium, Hub e emojis, concorrência do motor, HTTPS com certificado temporário e KPI. Carregamento, Studio, Workspace e Histórico passaram nos dois navegadores. No Firefox, o teste de Workspace precisou aguardar a persistência e a atualização do título. Histórico e KPI precisaram de ajustes na passagem de argumentos do Puppeteer para o Playwright nas cópias temporárias. Esses resultados não substituem uma rodada completa sem falhas.

No Firefox, Produtividade copiou `#0#0123` em vez de `#00123` nas três formas de cópia testadas. A falha persistiu com 110 ms entre as teclas e foi reproduzida com o frontend 3.8.1 no mesmo backend de teste. O campo em `Attendances.jsx` permanece intacto. É preciso verificar a digitação nessa plataforma antes de aprovar a atualização.

## Medições locais

Os dois builds usam as mesmas versões de dependências e Vite 8.4.4. Tamanhos JavaScript em kB após minificação, com gzip entre parênteses. Na candidata, Sistema, Console inferior e o seletor compartilhado são carregados conforme a navegação.

| Arquivo | 3.8.1 | 3.9.0 |
| --- | ---: | ---: |
| Principal | 820,21 (258,19) | 825,88 (260,19) |
| Configurações | 86,22 (27,85) | 73,40 (25,67) |
| Sistema | Integrado | 9,52 (3,84) |
| Console inferior | Ausente | 11,10 (4,55) |
| Seletor compartilhado | Integrado ao Studio | 77,94 (26,07) |

O tamanho de Configurações isolado não representa o custo de abrir todas as abas. O Vite mantém o alerta de arquivo principal acima de 500 kB. Com avisos consultados e conteúdo adicional desativado, a nova funcionalidade consulta as preferências internas e não procura versículos. A lista de usuários e as configurações de IA são requisitadas somente quando suas abas abrem.

Seleção de inéditos sem histórico prévio, 30 consultas por volume, Node 22.22.2, PostgreSQL 16 em Docker local. Os tempos incluem Prisma e a conexão local. RSS é a memória residente do processo Node, sem navegador nem PostgreSQL. CPU é o tempo acumulado no processo para as 30 seleções. As medições ocorreram com outros testes em execução.

| Registros | Mediana (ms) | p95 (ms) | RSS (MiB) | CPU usuário + sistema (ms) |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 3,22 | 7,84 | 67 | 47 |
| 100 | 5,56 | 16,19 | 69 | 78 |
| 1.000 | 10,04 | 30,28 | 69 | 63 |
| 10.000 | 8,28 | 13,01 | 70 | 125 |
| 50.000 | 20,59 | 37,33 | 65 | 171 |

O plano de busca em 50 mil registros usou os índices primários de versículo e histórico, com `Merge Anti Join`, `LIMIT 1` e execução SQL de 0,180 ms para o ponto medido. A base 3.8.1 não fazia seleção bíblica. O ensaio não mede a situação em que quase todos os registros já foram vistos. Nesse caso, a busca de inéditos pode percorrer grande parte do índice.

As 28 migrations originais foram aplicadas em uma base temporária, exportada com pg_dump e restaurada em uma segunda base com pg_restore. A atualização e uma instalação limpa com as 29 migrations passaram. Nenhum dado operacional foi copiado. O backup protegido da instalação continua sendo uma etapa da atualização futura.

Os dois navegadores passaram pelo fluxo de 13 capturas com contas de teste, incluindo histórico, recarga, abrir uma segunda aba, preferências, permissões, temas e interrupção por aviso. O alerta e o estado de falha são simulados. O acervo das capturas foi obtido pela Bible API. O diretório local `report/390` contém a galeria. A imagem de referência não acompanhou a especificação recebida, portanto falta a comparação visual.

No Chromium, uma sessão administrativa percorreu as abas IA, Usuários, Console e Geral dez vezes, sem ativar versículos. As leituras do Chrome DevTools Protocol foram feitas após a coleta de lixo, sempre em Geral. O número de listeners e nós se manteve estável nessa amostra curta. Houve três requisições internas por ciclo adicional e nenhuma chamada a `/api/console/next`.

| Ciclo | Heap JS (bytes) | Listeners | Nós | Requisições acumuladas à API |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 5.036.736 | 328 | 222 | 15 |
| 5 | 5.461.624 | 328 | 222 | 27 |
| 10 | 5.575.644 | 328 | 222 | 42 |

Ainda falta medir a retenção de memória e temporizadores em uso prolongado, a ocupação do pool sob carga sustentada e as renderizações React em sessão longa. A revisão automática bloqueou o novo teste ativo de IA pelo uso de credenciais armazenadas em chamadas externas. Não houve envio de chaves para homologação.
