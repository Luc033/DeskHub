# DeskHub 3.3.4 • auditoria para homologação

**Situação** — publicação autorizada pelo responsável em 18/12/2026 com o ajuste de rodapé de `96fe62e`. O modal exibe apenas a data e hora originais da consulta e o botão Fechar no rodapé. O teste no Chromium passou novamente. As limitações de validação externa e de builds descritas abaixo permanecem registradas. A referência de entrega é v3.3.3 (eda8555), incluindo o formulário de finalizados. A main de origem e38f564 só acrescentou os dois documentos do responsável. A v3.3.2 (8863a2e) serviu de referência comparativa.

## 1 a 3. Integridade, escopo e base

O ZIP disponibilizado em docs tem SHA-256 `4c7d4e00b749f43deee4e4d0f4fb8f1d99338c00e43cae9600a567158e76fefe`. O Markdown interno tem SHA-256 `22f32979816a4f862ff623159ebdacc057f786381d0ee02ad747a7bef35be2b4`, 415 linhas, 15 seções e o marcador final na linha 415. O Markdown solto tem escapes e formatação diferentes. Prevalecem o original do ZIP e a orientação posterior de usar 3.3.3 → 3.3.4.

Na referência, EditorToolbar só alternava visualização, histórico e limpeza. AttendanceEditor registrava os keymaps padrão e de histórico. Attendances consultava diretamente o provedor após 800 ms e aproveitava apenas razao_social. O novo teste de reprodução falhou inicialmente por ausência de formatCommands. Foram mantidos React 19.2.4, Vite 8.0.2, Tailwind 3.4.19, Lucide React 1.6.0, CodeMirror 6 (state 6.7.6, view 6.44.3, commands 6.11.2), Express 5.2.1 e Prisma 5.22.0. Sem dependência adicional. O produto usa a versão do manifesto frontend. O pacote interno do servidor conserva a numeração independente.

## 4. Editor

As linhas abaixo distinguem testes automatizados de inspeção e pendências. Evidências em frontend/tests/commands.test.js, formatting.test.js, backend/tests/editor.js, intelligence.test.js e kpi.test.js.

| Item | Resultado | Evidência e ressalvas |
|---|---|---|
| 4.1 Barra | Implementado e testado | Dois painéis, oito comandos, extensão, modos e histórico. Capturas 01, 05, 07 e 09. O formulário finalizado mantém a estrutura publicada sem comandos de escrita. |
| 4.2 Atalhos | Implementado e testado no Linux | Ctrl+B/I/K, Ctrl+Shift+3/8/7 e botões chamam run. Código e ícones por botão. Ctrl+Z/Y e Ctrl+Shift+Z. O tratamento de composição e AltGr foi testado em eventos sintéticos. Falta teclado físico ABNT2 e macOS. |
| 4.3 Seleção | Testado nos casos automatizados | Offsets UTF-16, seleção invertida, delimitadores vazios, remoção, saída, blocos separados, parcial segura e histórico. Seleção com marcas completas do mesmo tipo é reunida sob uma marca. A repetição remove o estilo unificado. Espaços externos ficam fora das marcas. Intervalos ambíguos podem ser recusados com aviso. |
| 4.4 Composição | Testado localmente, pendente externo | Três asteriscos balanceados permitem negrito e itálico. Incompletos ficam literais. Testes anteriores que consideravam toda abertura tripla ambígua foram atualizados. |
| 4.5 H3 | Testado | Linha e intervalo, fronteira da próxima linha e conversão de lista. Mantidas as decorações de 14 px, peso 700, recuo e espaçamento de 6 px. A prévia histórica requer ### no início da linha. |
| 4.6 Link | Implementado e testado | Inserir, editar, remover, validar URL, desfazer e abrir explicitamente com isolamento de opener. Diálogo compara o documento capturado. Corrida com alteração programática durante o diálogo revisada em código, sem ensaio específico. |
| 4.7 Listas | Testado | Conversão, remoção, continuação, item vazio, quebra no meio e Shift+Enter. Autocomplete tem precedência. A numeração considera a linha anterior e não altera o restante. A aparência ordenada conserva o negrito do DeskHub. |
| 4.8 Ícones | Testado | As 20 inserções e os respectivos textos foram comparados com iconRegistry no navegador. Filtro por calendário, preenchimento, fallback e caminho legado. Sem solicitação de PNG. A paleta é a publicada na 3.3.2. |
| 4.9 Estado e modos | Testado | Prévia inicial na tratativa, bruto nas notas, controles independentes, aria-pressed, histórico e cópia. A seleção lê tokens em cache. A visualização não é escrita. |
| 12.1 Persistência | Testado | Texto Markdown, emoji e espaços finais comparados após cópia, recuperação, falha de clipboard e finalização. Testes existentes de atalhos, menus, reautenticação, perda de resposta e duas abas. |

## 5 e 6. Cadastro na interface

| Item | Resultado | Evidência e ressalvas |
|---|---|---|
| 5.1 Cópia | Testado | Botão dentro do wrapper, imediatamente antes do validador. Vazio desabilitado, parcial com zeros, alfanumérico, falha simulada e finalizado. A máscara numérica foi testada no fluxo de edição. |
| 5.2 Identidade | Testado | Nome longo com trecho sem espaços, truncamento, categoria, Info sólido, spinner, retry e Fechar. Capturas 02–07 e 09. |
| 5.3 Estados | Parcialmente testado | Sucesso, inválido, 503, nova tentativa e legado no navegador. Parcial, 404, proteção e limites exercitados na camada de serviço. Falta conferir visualmente cada combinação de erro e cooldown. |
| 6 Diálogo | Testado | Diálogo nativo na camada superior, Escape, cópia individual, seis seções em claro/escuro, navegação por botões e rolagem interna. Capturas 08, 10, 11 e 13. Backdrop e retorno de foco implementados, sem leitor de tela real. |
| 6 Dados | Testado com fixtures | Valores ausentes, false, zero, capital, calendário sem conversão de fuso, código, CEP, CNPJ, QSA, históricos por ano e estruturas extras renderizadas como texto. Sem deduções fiscais. Não foi fornecido JSON real. |

## 7 a 11. Contratos e dados

Rotas Express após autenticação. As respostas cadastrais usam no-store. A identidade vem do token.

| Rota | Uso |
|---|---|
| POST /api/cnpj/lookup | Recebe cnpj e opcional retry booleano. Devolve code, snapshotId, cnpj normalizado, companyName, fetchedAt e source. A opção não libera limites. |
| GET /api/cnpj/snapshots/:id | Devolve id, cnpj, payload, fetchedAt e provider. Somente para o dono. Sem chamada externa. |
| POST /api/attendances/:id/complement | Recebe snapshotId. Somente finalizado compatível sem vínculo ou com o mesmo vínculo. Resposta inclui attachedAt. |
| POST /api/attendances e PUT de edição/finalização | Aceitam cnpjSnapshotId opcional e comparam a base. O servidor deriva o nome do snapshot. O detalhe e a listagem não trazem QSA. |

400 INVALID_CNPJ ou REFUSED, 400 INVALID_SNAPSHOT, 404 NOT_FOUND ou UNAVAILABLE, 403 BLOCKED, 429 LOCAL_LIMIT, PROVIDER_LIMIT ou PAUSED, 503 UNAVAILABLE ou STALE_LEASE, 504 TIMEOUT. retryAt em ISO quando aplicável. OK e PARTIAL são sucessos. A UI não grava avisos no nome empresarial.

| Item | Resultado | Evidência e ressalvas |
|---|---|---|
| 7 Transporte | Testado com provedor simulado | URL HTTPS fixa, User-Agent DeskHub/3.3.4, sem redirects, validação numérica e alfanumérica, timeout e teto de 512 KiB. JSON malformado, identidade divergente, HTML, falha de rede e status de erro. |
| 8.1 Modelo | Implementado e testado | CnpjSnapshot com UUID, proprietário, payload JSONB, provedor, versão e data, trigger de imutabilidade e FK composta. Attendance ganha cnpjSnapshotId, cnpjSnapshotAttachedAt e cnpjComplement opcionais. CnpjMiss e CnpjGovernor são separados. Nenhum backfill. |
| 8.2 Retenção | Testado | Reuso por usuário por 30 dias. Snapshot histórico continua disponível após TTL. prune em CnpjCacheService remove negativos vencidos e órfãos 30 dias após TTL, sob manutenção explícita. Sem varredura automática. Exclusão de usuário elimina snapshots e negativos por cascata, com desvinculação da relação de usuário de Attendance conforme schema anterior. Validar política organizacional antes da produção. |
| 8.3 Privacidade | Implementado, revisão contínua | Limites de profundidade, contagem e tamanho. Descarte de chaves sensíveis e mascaramento de documentos pessoais. Não há envio de texto para o provedor. Campos novos precisam de revisão de privacidade. Backups contêm dados e exigem proteção. |
| 9.1 Política | Consultada | Esquema e discussões oficiais. A página pública retornou 403, por isso os termos foram lidos no código oficial. Vedados crawling e consultas em massa. Nenhum CNPJ enviado para demonstração externa. |
| 9.2 Limites | Testado | PostgreSQL como coordenador, janelas móveis, intervalo e concorrência cumulativos. Não representam cota garantida do provedor. |
| 9.3 Concorrência | Testado em duas instâncias lógicas | Uma Promise por dono e CNPJ no processo. FOR UPDATE na linha do governador, relógio do banco e reserva antes da rede. Outra réplica ocupada pode responder PAUSED. Sem fila de espera. HTTP fora da transação. Lease com UUID liberada ao persistir o resultado e válida até timeout mais 5 s em caso de crash. A reserva permanece contabilizada. Reinício real do PostgreSQL manteve o contador. Sem ensaio de cluster físico ou queda de processo durante HTTP. |
| 9.4 Falhas | Testado com relógio injetado | 404 por 10 minutos. 400 não penaliza o provedor. 403/429 pausam imediatamente. Maior entre Retry-After e 1, 2, 5, 15 min com jitter inferior a 1 s. Três falhas transitórias com intervalo inferior a 5 min abrem o circuito. Próxima tentativa sob demanda após liberação, concorrência um. Sem polling. |
| 10 Sessão | Testado | Debounce de 800 ms, troca de CNPJ, descarte de resposta tardia, finalização pendente, abertura sem rede e complemento manual. Somente referência e campos do formulário no rascunho. Ausência de snapshot pode ser tratada ao abrir Info. Sem migração de textos antigos. |
| 10 Concorrência | Testado | Bloqueio da linha na edição, comparação de base, ID da sessão, repetição do POST, conflito de vínculo, snapshot alheio rejeitado até para admin e CNPJ divergente rejeitado. |
| 11 Organização | Implementado | Comandos e teclado em formatCommands, barra compartilhada, diálogo e seletor. CompanyIdentity encapsula o ciclo assíncrono. Serviços de transporte e cache separados do controlador. |
| 12.2 e 12.3 Integração | Testado em camadas | intelligence.test.js simula o lookup no servidor, grava snapshots reais no PostgreSQL isolado e usa rotas reais de detalhe e associação. cnpj.test.js usa adaptador com respostas controladas, concorrência, autorização HTTP e SQL. Sem teste ponta a ponta com fornecedor real. |

### Configuração do serviço

| Ambiente | Inicial | Unidade |
|---|---:|---|
| CNPJ_PER_MINUTE | 10 | tentativas por 60 segundos |
| CNPJ_PER_DAY | 200 | tentativas por 24 horas |
| CNPJ_INTERVAL_MS | 3000 | milissegundos entre reservas |
| CNPJ_TIMEOUT_MS | 8000 | milissegundos |
| CNPJ_CACHE_DAYS | 30 | dias |
| CNPJ_NEGATIVE_MINUTES | 10 | minutos |

Concorrência global fixada em 1 para segurança. A entrada autenticada é limitada a 60 consultas por minuto por usuário e processo. Mantenha a mesma configuração em todas as réplicas. O estado global sobrevive a reinícios no mesmo PostgreSQL. Alterações no ambiente exigem recriação do backend.

Fontes oficiais consultadas — [esquema](https://github.com/BrasilAPI/BrasilAPI/blob/main/pages/docs/doc/cnpj.json), [termos no código](https://github.com/BrasilAPI/BrasilAPI/blob/main/pages/index.js), [667](https://github.com/BrasilAPI/BrasilAPI/issues/667), [835](https://github.com/BrasilAPI/BrasilAPI/issues/835) e [826](https://github.com/BrasilAPI/BrasilAPI/issues/826).

## 12.4. Banco, regressão e desempenho

Ambiente Linux, Node 24.22.3 no host, PostgreSQL 16.16 em Docker com porta apenas local, Compose 2.40.3, Chromium e Firefox ESR. Dados sintéticos. Nenhuma conexão com o banco de produção.

| Verificação | Resultado observado |
|---|---|
| Referência 3.3.2, com schema igual ao da 3.3.3 | 23 testes de frontend e 5 de backend passaram. Na 3.3.3 publicada também foram 23 e 5. |
| Candidato 3.3.4 | npm test passou nos 30 testes frontend e 9 backend, sem testes ignorados. Lint e build Vite passaram. Avisos de Browserslist e bundle acima de 500 kB. |
| Navegadores | Chromium exercitou o fluxo cadastral, os 20 ícones e a combinação dos módulos. Firefox ESR executou a regressão de edição. Capturas do Chromium em 1920×1080, 1366×768, 768×900 e 390×900, com temas claro e escuro e movimento reduzido. |
| HTTP adicional | Em fresh_test, a rota real com autenticação e transporte externo simulado rejeitou chamada anônima com 401. Três POST concorrentes resultaram em um envio. Confirmados cache, detalhe mascarado e criação com 201, nome derivado e Markdown preservado. |
| Instalação e atualização | Migration única 20261218000100_cnpj_snapshots. Base de 21, banco vazio e restauração isolada chegaram a 22. Prisma validate, generate, db:check, db:deploy e migrate status passaram. Todos os 22 checksums coincidiram. As 21 migrations anteriores são idênticas às da tag de origem. |
| Backup e restauração | pg_dump -Fc da base sintética com SHA-256 69359200ae12c6eb84c4f0bf496d7cbf0d9d9e341830cb48da1757809279263d. Duas restaurações independentes, uma antes e outra após aplicar a nova migration. Contagens e impressões digitais dos campos históricos coincidiram em um usuário, atendimento, KPI, preferência, linha em dh_search e oito índices. É uma amostra pequena. |
| Docker | docker compose config -q passou. Builds sequenciais com Dockerfiles originais falharam. No frontend, npm apresentou Exit handler never called e ELSPROBLEMS. No backend, os índices Alpine retornaram HTTP 403. Em containers isolados sem rede com Node 20.20.2 e dependências pré-instaladas, passaram npm ls e build do frontend, geração Prisma e carga das rotas. Essa verificação complementar precedeu os últimos ajustes de concorrência e teclado. Repetir os builds completos antes de liberar. |

Durante a validação, o teste antigo esperava o fetch direto do navegador. A fixture foi transferida para o servidor. No Firefox a digitação simulada de Enter passou a continuar listas e duplicava os marcadores da fixture. A fixture agora usa Shift+Enter para quebras literais, com testes separados de continuação. O teste de integração passou a obter o rascunho antes da remoção normal pelo autosave e comparar com o registro após finalizar.

### Medições locais

Tempos em ms. Os números de navegador são mediana e máximo. Os demais são p50 e p95. São amostras de desenvolvimento, com bancos pequenos e sem latência do provedor.

| Cenário | Mediana | p95 | Máximo |
|---|---:|---:|---:|
| Digitar em 57.600 unidades UTF-16, Chromium 3.3.2 | 25 | — | 39 |
| Mesmo cenário na suíte final 3.3.4 | 26 | — | 30 |
| Ler estado de negrito com seleção fixa, 100 leituras, Node | 0,00084 | 0,015 | — |
| Alternar negrito, 100 operações, Node | 1,21 | 3,51 | — |
| Cache por usuário, 30 operações | 7,64 | 21,12 | — |
| Detalhe cadastral HTTP local, 30 operações | 5,94 | 24,39 | — |
| Lista HTTP com um atendimento, 30 operações | 7,46 | 17,06 | — |

A amostra de comandos foi feita durante a implementação. O custo de seleção não inclui layout do navegador. O parser fica em cache por documento. O governador serializa a leitura de cache e reserva sob lock curto. Grandes documentos com muitos tokens, QSA extenso e contenção na linha global merecem acompanhamento.

## 13. Rastreabilidade

| Etapa | Commit ou evidência |
|---|---|
| 1. Auditoria e reprodução | 10f9779 e logs da referência |
| 2. Comandos, barra e teclado | fcae0ca |
| 3. Links, estilos e linhas | ef3d9eb |
| 4. Catálogo | 44e01e4 |
| 5. Modelo e vínculos | 0a0a990 |
| 6. Provedor e controle de tráfego | cdf316a |
| 7. Formulário cadastral | 8af4a35 |
| 8. Regressão, concorrência e navegador | d979001 e 93ea5e6 |
| 9. Documentação e versão | README, CHANGELOG, manifesto e lockfile frontend, este relatório e guia de atualização. O pacote contém commits.txt e arquivos.txt relativos a e38f564. |

## 14 e 15. Roteiro de homologação e decisão

1. Em instalação isolada, validar os builds sequenciais com o [guia de atualização](docs/ATUALIZAR-3.3.4.md). Conferir a versão no rodapé e o status das 22 migrations. Não executar o bloco de produção antes de existir a tag homologada.
2. Nos dois editores, usar teclado ABNT2 físico e macOS. Conferir atalhos, AltGr, composição, seleção, undo, redo, escolha de ícones, link e alternância da prévia. Testar o fluxo cadastral usando leitor de tela e foco por teclado. Confirmar que Escape retorna ao formulário.
3. No sistema externo autorizado, colar os exemplos abaixo. Verificar negrito e itálico simultâneos, link funcional com URL inteira, ícone no trecho em negrito e lista numerada. Comparar o texto bruto copiado com o original. Registrar divergências antes de liberar.
4. Reabrir finalizados pela busca e pela lista, confirmar os dois painéis travados, cópia fiel e ausência de autosave. Verificar complementos posteriores e datas separadas. Revisar política de retenção e permissões de backup.
5. Registrar aprovação expressa antes de integrar à main e criar uma nova tag. A branch, o pacote e os testes locais não constituem publicação ou homologação externa.

```markdown
***Operação fiscal***
**[Ajuda](https://example.org/guia_(teste))**
**Preferências ![preferencias](images/cog.png)**
1. Primeiro item
2. Segundo item
```

Pendências externas — builds limpos, Windows e PowerShell, ABNT2 físico, macOS, leitor de tela e renderização no destino. Não foi feita chamada ao provedor real. O comportamento de um cluster físico durante queda de rede e a carga com grande volume de históricos não foram medidos.
