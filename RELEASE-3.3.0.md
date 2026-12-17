# DeskHub 3.3.1 — conclusão do roteiro 3.3.0

A tag v3.3.0 (d58acfb) permanece com a implementação anterior. A revisão integral do roteiro chegou à main em 2ff9dab. A correção foi preparada em release/3.3.0, renomeada para release/3.3.1 após confirmação do responsável. Base de dados de referência v3.2.1 (fd7d3d7). [Atualização Windows, backup e retorno de código](docs/ATUALIZAR-3.3.1.md).

## Comparação com as referências

| Interface | Mantido e completado | Evidência sintética |
|---|---|---|
| Metas | Quatro cards, banner e ações da imagem 01. Foco em Cancelar na restauração, validação de horas e minutos, saída protegida e padrões da API | [KPI](docs/screenshots/3.3.1/goals.png) |
| Exclusão | Ícone, identificação pelo número interno e aviso vermelho da imagem 02. Empresa e ticket quando presentes. Cancelar recebe foco. Proteção do rascunho, reconciliação após perda da resposta, 404 e conflito de escopo. Lote exige EXCLUIR, UUIDs e conferência do conjunto inteiro em transação serializável | [Exclusão](docs/screenshots/3.3.1/delete.png) |
| Recuperação | Histórico, card de metadados e três ações da imagem 03. Indicador ao adiar, segunda confirmação antes de descartar apenas a revisão local. Cancelar retorna ao rascunho | [Recuperação](docs/screenshots/3.3.1/recovery.png) |
| Histórico | Lupa à esquerda da data, cartões com trechos reais e marcação React. Exclusão coletiva oculta na pesquisa, conforme regra funcional. Detalhe obtido por UUID. Finalizados permitem leitura e cópia sem montar formulário editável | [Recolhida](docs/screenshots/3.3.1/collapsed.png) · [Expandida](docs/screenshots/3.3.1/expanded.png) · [Resultados](docs/screenshots/3.3.1/results.png) · [Espera](docs/screenshots/3.3.1/loading.png) · [Erro](docs/screenshots/3.3.1/error.png) |
| Filtros | Modal com resumo, campos agrupados e barra de ações da imagem 05. Inclui descrição, número interno e seletores de correspondência. Mais alto que a referência, com rolagem | [Desktop](docs/screenshots/3.3.1/filters.png) · [Notebook](docs/screenshots/3.3.1/filters-laptop.png) · [Escuro 390 px](docs/screenshots/3.3.1/filters-small.png) |

Os diálogos usam dialog nativo, nomes e descrições acessíveis, foco seguro, Escape, retorno de foco, bloqueio durante envio e redução de movimento. A revisão visual foi por composição, sem comparação automática pixel a pixel.

## API e consulta

POST `/api/attendances/search` recebe JSON. Exemplo válido para a API pública via Vite.

```json
{"query":"rejeição 225","filters":{"mode":"smart","categories":["Fiscal"],"type":"phone","fields":["tratativa","descricao","companyName","cnpj","ticket"],"sort":"relevance"},"pageSize":24,"cursor":null}
```

Resposta com items, total, hasMore e nextCursor. Cada item traz metadados e, quando disponível, match.field e match.parts com text e highlight. Um único trecho prioritário por cartão. A API de pesquisa omite os textos integrais de tratativa e anotações. GET `/api/attendances/categories` obtém categorias históricas e GET `/api/attendances/:id` o detalhe. O cliente combina categorias históricas, cadastradas e fixas. GET `/api/attendances?day=2026-12-17` retorna o dia e hoje para indicadores. O GET sem parâmetros continua disponível para os consumidores anteriores.

Todas as consultas e os detalhes usam req.userId, inclusive para administradores. Busca, categorias e detalhe usam no-store. Validação por listas permitidas, parâmetros Prisma, curingas escapados, texto renderizado sem HTML e timeout SQL de 12 s. Limites de 300 caracteres, 20 elementos no parser, até 60 resultados por resposta e 10 termos por grupo adicional. O cursor contém deslocamento autenticado com HMAC do usuário, consulta, filtros e tamanho. Empates usam abertura e UUID. Cada página usa uma fotografia própria do banco. Escritas concorrentes podem deslocar resultados entre páginas. O cliente elimina UUIDs repetidos e reinicia após alterações locais. Refaça a pesquisa para atualizar o conjunto após alterações externas. Espera de 350 ms, Enter imediato, abortamento e controle sequencial de respostas.

- Inteligente combina trechos normalizados, texto português, trigramas por palavra e equivalências locais. Exige os termos de cada grupo, admitindo aproximações para palavras elegíveis. Limiar 0,62. O erro certifcado teve similaridade 0,643 com certificado e 0,455 com certidão. DIFAL e diferencial de alíquota, NF-e e NFe, NFC-e e NFCe, NFS-e e NFSe, ICMS-ST e ICMS ST são pares controlados. A forma longa com espaços é reconhecida como grupo completo. A busca usa somente infraestrutura local.
- Frase exata exige a sequência normalizada em um campo. Todas as palavras admite termos distribuídos. Qualquer palavra aceita uma alternativa geral, mantendo restrições direcionadas e frases. Aspas fixam uma sequência. OR separa grupos simples. O agrupamento implícito de cada modo é avaliado antes do OR. Exclusões com sinal de menos e filtros do modal valem para todos os grupos. Sem parênteses ou álgebra aninhada.
- Exemplos de cláusulas independentes dos checkboxes — `cnpj:01ABC34501DE35`, `empresa:"Comércio Açúcar"`, `ticket:#0012`, `descricao:"ICMS diferido"`, `tratativa:"rejeição 225"`, `anotacoes:certificado` e `atendimento:248`. O número é interno. A operação sempre utiliza UUID.
- Os campos padrão são tratativa, descrição, empresa, CNPJ e ticket. Anotações exigem seleção ou operador. O CNPJ mantém letras e zeros. O ticket ignora o prefixo de apresentação. Os filtros específicos são exatos ou parciais, sem fuzzy. Números curtos isolados também podem procurar segmentos dos identificadores. Códigos em texto respeitam limites de token.
- Combinação AND entre filtros. Categorias usam OR. Períodos por abertura ou finalização em America/Sao_Paulo com fim exclusivo no dia seguinte, incluindo intervalos abertos. Finalização sem data fica fora de intervalos de fechamento. Empresa aceita contém ou exata. Descrição admite trecho, frase ou todos os termos. Também há tipo, status, número interno, obrigatórias e excluídas. Limpar filtros conserva a consulta. Fechar a pesquisa restaura a lista diária.
- Ordem padrão por identificador exato, empresa exata, frase na descrição, frase na tratativa, cobertura, alternativa parcial, aproximação e sinônimo. A ordenação cronológica é opcional. A busca literal e os trigramas consideram o texto completo. A etapa adicional de stemming português usa os primeiros 100 mil caracteres de cada campo textual para limitar o custo. A seleção de trecho aproximado é heurística e pode não gerar destaque para toda variação linguística.

## Banco e medições

As 20 migrations anteriores permanecem idênticas, incluindo o SHA-256 d31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1. A migration adicional [20261217000200_attendance_search](backend/prisma/migrations/20261217000200_attendance_search/migration.sql) requer PostgreSQL UTF-8, pg_trgm 1.6 e unaccent 1.1 disponíveis no postgres:16-alpine testado. A projeção dh_search usa dh_document e dh_fold STABLE. O trigger dh_sync_search atualiza as colunas derivadas após inclusão e mudança de campos pesquisáveis. Status, datas e categoria vêm da linha original. A FK propaga remoções. GIN por trigramas em empresa, descrição e tratativa. B-tree por usuário e abertura, usuário e documento ou ticket com comprimento limitado apenas no índice. A projeção contém dados privados e exige as mesmas proteções de acesso e backup do banco. Não desative triggers durante importações. Uma futura retirada requer migration revisada, começando pelo trigger, funções dependentes e projeção. Preserve extensões compartilhadas. O retorno de código dispensa remoção dessas estruturas.

PostgreSQL 16 em Docker, limite do ambiente de 4 CPUs e 16 GiB. Base sintética de um usuário, notas de atendimento de aproximadamente 110 caracteres com 1% de textos de aproximadamente 5,4 mil caracteres. 5% de correspondências de rejeição 225. Tempo em ms do serviço Node com total e página, sem rede externa. Amostra exploratória única em cada tamanho, antes do ajuste final de limiar. RSS do processo Node entre 53 e 55 MiB.

| Linhas | Ticket exato | Tipo sem seletividade | Página 2 | Rejeição 225 | Índices da projeção | Atualizar 100 |
|---:|---:|---:|---:|---:|---:|---:|
| 1.000 | 14 | 6 | 5 | 12 | 560 KiB | 20 ms |
| 10.000 | 5 | 19 | 16 | 28 | 10.056 KiB | 22 ms |
| 50.000 | 7 | 124 | 102 | 112 | 23 MiB | 24 ms |
| 100.000 | 11 | 270 | 266 | 174 | 38 MiB | 33 ms |

Antes do índice, inserir mil registros levou 23 ms e atualizar cem levou 3 ms. Após a migration, inserir lotes de 9, 40 e 50 mil levou 1,57, 7,45 e 9,12 s. EXPLAIN ANALYZE do ticket exato usou dh_ticket e Attendance_pkey com 0,211 ms de execução SQL. Na instalação limpa a migration levou 18 ms, no backup restaurado de mil registros 78 ms e em cem mil 4,98 s. ShareRowExclusiveLock observado durante pelo menos 4,73 s. Programe manutenção com escritas suspensas. Os valores variam com hardware, volume, concorrência e textos.

Medição final em 100 mil registros, 20 repetições por caso, RSS de 52 a 63 MiB. Houve concorrência com testes durante parte da coleta.

| Consulta | p50 | p95 |
|---|---:|---:|
| ticket:987 | 4 ms | 16 ms |
| rejeicao 225 | 109 ms | 133 ms |
| Tipo phone | 171 ms | 252 ms |
| certifcado digital sem ocorrência | 1.959 ms | 2.253 ms |

A consulta aproximada ampla excedeu a meta indicativa de 500 ms. Cálculo textual por linha, contagem exata e deslocamentos altos podem elevar o custo. Não há corte temporal.

## Testes e rastreabilidade

- Aprovados lint, 15 testes frontend, build Vite e 5 testes de nível superior do backend, incluindo integração HTTP, PostgreSQL, Chromium e Firefox ESR. Cobertura de dados sintéticos em anos distintos, dois usuários e registros sem dono, CNPJ alfanumérico, texto longo, operadores, precisão numérica, XSS literal, entradas inválidas, cursor adulterado ou de outra conta, filtros, exclusões, revisão local, reautenticação, autosave, editores, undo/redo, clipboard e KPIs. Chromium verificou cancelamento, foco, Tab, Shift+Tab, Escape, redução de movimento, respostas atrasadas, 1920×1080, 1440×950, 1366×768 e modal em 390×844. Firefox exercitou metas, pesquisa e editores. A cobertura de temas e dimensões foi amostral.
- Aprovados instalação limpa, upgrade de v3.2.1, db:check, db:deploy, status, backup pg_dump -Fc e restauração pg_restore em outro banco. Os mil registros foram indexados após o upgrade da restauração. Testes também em instalação independente com 100 mil registros. Nenhum banco real foi acessado.
- Docker com frontend Node 20 Alpine e API Node 20 Alpine em rede interna, Vite e PostgreSQL 16. O módulo e o POST autenticado pelo proxy retornaram 200 com 24 itens de 5.000. A API também passou em Node 22 Debian. Falha de infraestrutura no build original do backend por HTTP 403 dos repositórios apk. Na imagem de teste, sem mudar o Dockerfile versionado, foram omitidas instalações do apk e o entrypoint Tini, com libssl.so.3 da imagem base exposta em /lib para o Prisma. A cadeia de certificados do ambiente foi montada apenas nos builds. Não foi validada a reconstrução integral com Chromium e Tini no backend nem a execução do roteiro no Windows real. Vite avisou sobre chunks acima de 500 kB e cadastro de navegadores desatualizado.
- Commits fbe656f (diálogos), ce98af8 (KPI), a6e8795 (exclusão), 8db2cbd (recuperação), ab9a2de (API), 91519b2 (histórico), eef8062 (filtros), 09bac02 (calibração e ordem de migration), b5b5d9d (interface) e 14718ef (regressão). Para listar todos os arquivos da correção use `git diff --name-status 0f3c86c v3.3.1`. A alteração do roteiro pelo usuário permanece no commit 2ff9dab. Consulte o histórico original da versão publicada com `git show v3.3.0:RELEASE-3.3.0.md`.
