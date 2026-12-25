# DeskHub 3.11.1 — entrada de documentos fiscais

Implementação local sobre a versão 3.11.1. Sem implantação, alteração de versão, migração de produto ou publicação. Banco e analisador temporários usados nos testes. As capturas contêm apenas dados sintéticos.

[Galeria local do Chromium e Firefox](../../report/311/galeria-entrada.html) · [Antes](../../report/311/before.json) · [Depois](../../report/311/after.json)

## Diagnóstico e decisões

O menu de escolha exigia um passo adicional. As opções de arquivo, texto e chave competiam pela atenção e a entrada em lote já mostrava controles da análise sem documentos. O contrato do servidor recebe um único ZIP, valida o conteúdo e prepara a sessão. A consulta de progresso informa se o trabalho continua, sem contagem parcial. Por isso a interface apresenta progresso indeterminado e só preenche as métricas de leitura após a resposta.

- `frontend/src/App.jsx` liga o retorno da entrada individual ao Hub pelo navegador da aplicação. A tela anterior era um menu que deixou de existir. Voltar do lote mantém a sessão em memória enquanto o módulo permanece aberto. Voltar de uma leitura mantém os campos de entrada. Cabeçalho global, console e rodapé permanecem os do DeskHub.
- `frontend/src/LeitorNfe.jsx` coordena as modalidades, reusa o serviço de normalização, o leitor, o cancelamento e o decodificador. A chave aceita o CNPJ alfanumérico já previsto pelo código. A barra mede comprimento, sem consultar a SEFAZ. A entrada não cria uma rota por modalidade.
- `frontend/src/features/nfe/Entry.jsx` e `entry.css` centralizam cabeçalho, navegação, seleção, arraste, colagem e chave. A composição de 55/45 passa para uma coluna conforme a largura útil. O texto pode ser redimensionado. Erros mantêm a entrada. O sucesso individual abre diretamente o resultado, sem uma etapa intermediária.
- `batch/Import.jsx` apresenta a entrada de lote, resumo e lista de dez linhas por página. `batch/Workspace.jsx` preserva o processamento automático, a confirmação com ressalvas, a escolha de versão conflitante, a troca de lote e as ações de análise. O painel de modelos continua disponível na análise após a importação. Na entrada vazia ficam as instruções de envio.
- `batch/pack.js`, `frontend/package.json` e lockfile usam fflate 0.8.4 sob demanda, mesma versão do backend, para juntar XMLs soltos sem recompressão. Um ZIP pronto segue intacto. Limite local de 2.000 arquivos e 50 MiB incluindo a embalagem dos XMLs soltos. Nomes repetidos recebem prefixos no pacote. O servidor mantém suas validações. Não há extração de ZIP no navegador.
- `backend/tests/fiscal311.browser.cjs`, `entry.browser.cjs`, `load311.cjs` e `frontend/tests/fiscal-entry.test.js` cobrem a nova navegação, arquivos e medições. O ensaio de carga densa por TLS em duas contas teve seus seletores adaptados, mas não foi executado nesta rodada.

## Leitura dos resultados

“Arquivos selecionados” conta a seleção do usuário. Um ZIP conta como um arquivo. “Arquivos válidos” conta os XMLs lidos conforme o serviço e pode incluir duplicados e versões em conflito. “Com inconsistências” inclui erros de leitura e versões ainda isoladas. Não somar os quatro cartões. A lista mostra os registros da sessão e, após uma resolução, reflete a versão escolhida. Os tamanhos internos de um ZIP não são retornados pelo serviço.

O lote pode ser removido ou substituído por inteiro. Inclusão incremental e exclusão unitária depois do processamento exigiriam reconstruir a sessão e rever os conflitos, as referências e os totais. Não foram simuladas localmente. Para alterar a composição, substitua o lote. A troca de modalidade preserva a sessão em memória, sujeita à expiração do servidor.

## Verificações

Resultado final de 116 testes automatizados aprovados e zero reprovados nas três suítes listadas abaixo. Lint, TypeScript e build passaram. O Vite avisou sobre chunks acima de 500 kB. Os roteiros de entrada também passaram no Chromium e no Firefox após os ajustes do teste de histórico. Os arquivos de log registram os cenários negativos intencionais de XML inválido e rede indisponível.

- Frontend com 93 testes existentes e quatro novos de empacotamento. Testes de preservação do ZIP, homônimos, extensão, limites e 2.000 entradas.
- Backend com teste fiscal de modelos entre três contas em PostgreSQL descartável. A primeira chamada sem a configuração de integração foi ignorada pelo próprio teste. A execução com RESOURCES_QA e o banco isolado passou.
- Python com 18 testes de test_fiscal e test_sessions, inclusive isolamento por proprietário e conflitos.
- A regressão integrada fiscal passou nos dois navegadores antes dos ajustes finais de densidade e resumo. Cobriu leitura, navegação em itens, links diretos, modelos e lote parcial. Chromium verificou respostas de JSON, CSV, TXT, XLSX e PDF. A suíte Firefox não cobre downloads via CDP.
- A suíte específica de entrada exercita arraste e seleção, texto inválido e válido, permissão de colagem simulada, limpeza, falha de rede induzida, preservação do texto, bloqueio de envio duplo, zeros iniciais, excesso, formatação, comprimento, dígito incorreto, teclado, histórico, mudança de modo, arquivos mistos, duplicidade, conflito, confirmação e remoção de lote. A captura de processamento individual mantém a resposta de teste pendente até a captura. Nenhum atraso foi adicionado ao produto.
- Ajustes nos testes para normalizar quebras CRLF do XML em textarea e aguardar o evento popstate ao voltar no mesmo documento. Firefox não gerou o carregamento de página que a espera anterior pressupunha. O comparador de desempenho aceita o rótulo do menu antigo na referência.
- Capturas nas larguras de 1920, 1600, 1366, 1280, 1024, 768 e 390 px nas alturas solicitadas. O contraste foi verificado com axe na entrada e no resumo processado em tema claro. Revisão visual do tema escuro, sem certificação WCAG ou teste com leitor de tela nesta rodada.
- O ajuste final para notebooks tornou a ação da chave visível acima do console em 1280 × 720. A composição mantém o ícone do módulo e ações Colar e Limpar exigidos pelo texto, além do cabeçalho real. O lote apresenta um resumo complementar compacto em vez de repetir cartões.

## Desempenho

Chromium no mesmo computador, mesma API, ZIP sintético com chaves distintas e um item por documento. Referência no build anterior da worktree integration3111. Cada par apresenta antes → depois. Tempo até a confirmação inclui envio, processamento, consultas de progresso e rede local. Renderização é a espera entre resposta e presença do novo nome e resumo no DOM. O total é medido diretamente, com arredondamento independente. Memória é uma amostra do heap JavaScript usado. Intervalo é a maior distância entre quadros observada, em ms.

| XMLs | Confirmação ms | Renderização ms | Total ms | Heap MiB | Elementos DOM | Intervalo ms |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 364 → 413 | 31 → 87 | 396 → 500 | 7 → 6 | 1106 → 1085 | 17 → 33 |
| 10 | 1731 → 642 | 32 → 23 | 1763 → 665 | 6 → 6 | 1106 → 1112 | 282 → 18 |
| 100 | 1839 → 2370 | 21 → 127 | 1859 → 2497 | 7 → 7 | 1106 → 1116 | 24 → 134 |
| 500 | 8115 → 7172 | 86 → 18 | 8202 → 7190 | 7 → 7 | 1106 → 1116 | 203 → 281 |
| 1000 | 9950 → 13185 | 14 → 34 | 9963 → 13219 | 8 → 7 | 1106 → 1116 | 23 → 204 |
| 2000 | 19525 → 10449 | 17 → 30 | 19541 → 10479 | 7 → 7 | 1106 → 1116 | 34 → 34 |

Uma execução por tamanho e build. Os documentos retornados foram contados nos 12 casos. A lista limita a quantidade de linhas montadas. A amostra inclui aumentos de tempo em 1, 100 e 1.000 documentos e um intervalo de 281 ms com 500. A variação não permite atribuir causa ou afirmar equivalência estatística. Para uma decisão sobre latência, repetir em máquina ociosa com ordem alternada e comparar medianas e percentis. As medidas não representam memória total do navegador, pico de RAM ou concorrência entre usuários.

## Matriz de aceitação

| Nº | Critério | Resultado | Evidência ou limite |
|---|---|---|---|
| 1 | Referência visual | Aprovado | Galeria, entrada e notebook |
| 2 | Shell global | Aprovado | Cabeçalho e console nas capturas |
| 3 | Centralização | Aprovado | Limite de 1320 px em desktop |
| 4 | Duas colunas | Aprovado | Desktop e notebook |
| 5 | Três cartões | Aprovado | Arquivo, texto, chave |
| 6 | Seleção explícita | Aprovado | Botões individuais e de lote |
| 7 | Estados de upload | Parcialmente aprovado | Arraste, processamento, erro e resultado. Sucesso abre a leitura sem aviso separado |
| 8 | XML extenso | Parcialmente aprovado | Campo redimensionável com rolagem. Sem teste de colagem no tamanho máximo |
| 9 | Contador | Aprovado | Parcial, completo e 45 caracteres |
| 10 | Validação clara | Aprovado | Comprimento separado do dígito verificador |
| 11 | Modalidades | Aprovado | Retorno ao lote e preservação da chave |
| 12 | Entrada em lote | Aprovado | Área horizontal e adaptação móvel |
| 13 | Indicadores reais | Aprovado | Quatro XMLs, três lidos, um duplicado e três com problemas, incluindo duas versões conflitantes |
| 14 | Processamento | Aprovado | Indicadores em arquivo, texto e lote |
| 15 | Movimento contido | Aprovado | Animações CSS e regra de movimento reduzido |
| 16 | Ícones | Aprovado | Lucide já usado no projeto |
| 17 | Português | Aprovado | Revisão dos rótulos e alertas |
| 18 | Responsividade | Aprovado | 28 combinações de navegador, dimensão e modalidade sem excesso horizontal na entrada |
| 19 | Acessibilidade | Parcialmente aprovado | axe sem violações nos dois recortes e teclado na chave. Leitor de tela e percurso completo ainda sem verificação manual |
| 20 | Funcionalidades fiscais | Aprovado | Regressão integrada e testes Python dentro do escopo |
| 21 | Contratos de API | Aprovado | Normalização e ZIP existentes, sem mudança de rotas |
| 22 | Banco | Aprovado | Sem mudança de schema ou migração do produto |
| 23 | Desempenho | Parcialmente aprovado | Lotes completos, DOM limitado e latência variável na amostra |
| 24 | Testes relacionados | Aprovado | Suítes listadas acima |
| 25 | Documentação visual | Aprovado | Galeria local com capturas reais |

## Reprodução

Usar banco descartável e analisador temporário conforme as verificações de host e porta em `backend/tests/fiscal311.browser.cjs`. Compilar o frontend. Na pasta backend, executar `node tests/fiscal311.browser.cjs` para a regressão, acrescentando `--firefox` com FIREFOX_BIN configurado para o segundo navegador. Definir QA_ENTRY como `checks` para o roteiro da nova entrada e QA_AXE como o caminho absoluto de axe.min.js. Para reproduzir as medições, usar QA_ENTRY igual a `bench` em Chromium, primeiro com QA_BASELINE apontando para a distribuição anterior e depois sem essa variável. Os artefatos ficam em `report/311` e `report/311/firefox` e não são publicados.
