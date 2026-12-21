# DeskHub · Escolha de tecnologias para automações dinâmicas

[Auditoria e proposta](AUDITORIA.md) · [Pranchas](wireframes.html)

**Decisão sugerida**. Evoluir o interpretador existente com referências tipadas e validação explícita. Começar pelos contratos com JSDoc. Após aprovação, priorizar TypeScript incremental e fast-check como ferramentas de desenvolvimento. Avaliar Radix em um controle isolado. Nenhuma dependência adicional é indispensável para o fluxo 528 → 539.

## Base, método e separação das camadas

Na 3.6.1 local, frontend/package.json declara React 19.2.4, Vite 8, CodeMirror 6 e tipos React. Backend Node, Express 5, Zod 4 e Prisma 5.22.0. Dockerfiles usam Node 24 Alpine nas etapas com Node. Inspeção dos manifestos, lockfiles e frontend/src não encontrou reactflow ou @xyflow/react. Canvas.jsx usa SVG e escala própria. A diretriz é preservar a camada visual. Se a base de integração incluir React Flow, mantê-lo como editor gráfico e converter nós e arestas no contrato abaixo. Na cópia auditada preservar o canvas atual. Instalar React Flow aqui seria uma decisão independente de migração visual.

**Fronteira proposta**. Canvas → adaptador de definição → validador compartilhado → prepare → plano de alterações → aplicação protegida ou simulador. Posições, zoom e seleção visual não determinam ordem. Ordem de controle vem das arestas, dependências de dados vêm das portas. Nenhum tipo de biblioteca visual entra no contrato persistido. Manter a paridade de engine.js e engine.mjs até haver uma única origem de build verificável.

A análise de custo é qualitativa, baseada no código e na documentação oficial. Nenhuma biblioteca candidata foi instalada, embarcada ou submetida a benchmark nesta etapa. Não confundir tamanho publicado no registro com bytes baixados pelo navegador. Licenças abaixo são as declaradas pelos projetos indicados. Antes de integrar, conferir versão fixada, transitivas, avisos e vulnerabilidades do lockfile. Todos os caminhos propostos operam localmente, sem serviço pago, telemetria necessária ou mudança de topologia do Docker.

|Tecnologia|Camada|Impacto esperado no navegador de produção|Decisão|
|---|---|---|---|
|TypeScript|Contratos e verificação|Sem runtime do compilador|Priorizar gradualmente|
|fast-check|Testes|Nenhum se isolado em testes|Priorizar após aprovação|
|Radix UI Primitives|Interação visual|JS adicional por controle e utilitários comuns|Piloto seletivo|
|Rete.js Engine|Execução|Segundo modelo de grafo e runtime|Aproveitar conceitos|
|XState|Ciclo de vida|Runtime de máquinas e atores|Adiar|
|JSONata|Expressões|Interpretador adicional|Descartar neste recorte|
|JMESPath|Projeção de JSON|Parser e avaliador adicionais|Adiar|
|RE2|Padrões personalizados|WASM no cliente ou binário no servidor|Condicional, fora do recorte|

## 1 · Radix UI Primitives

- **Finalidade e ganho**. Primitivos sem tema imposto para Select, DropdownMenu, Popover, Dialog, Checkbox, Switch e Tooltip. Poderiam reduzir a manutenção de foco, posicionamento, teclado e fechamento no inspetor Controls.Choice e em menus aninhados.
- **Compatibilidade e custo**. Select declara suporte a React 19. Revestir primitivas com os componentes DeskHub, classe de tema no portal, tokens de index.css, Lucide e estados por atributos. Preservar HTML semântico. Medir montagem de listas, listeners, portais e posicionamento de overlays. Select traz utilitários de foco, composição e posicionamento. Importar apenas primitivas usadas no módulo carregado sob demanda. Select simples não cobre sozinho o combobox pesquisável do Picker.
- **Segurança e manutenção**. MIT. Manter avisos, verificar leitura por tecnologia assistiva, foco de retorno, atalhos do modal, Esc em camadas e seleção CodeMirror. Renderizar rótulos como texto. Não espalhar APIs da biblioteca por todos os painéis.
- **Alternativa e decisão**. Manter Picker e evoluir Choice. Autorizar futuramente piloto de Select simples e Popover com o mesmo tema e sem duplicar busca. Expandir só se reduzir manutenção e passar testes de teclado, portais, contraste e bundle. [Primitivas](https://www.radix-ui.com/primitives/docs/overview/introduction) · [Select](https://www.radix-ui.com/primitives/docs/components/select) · [Dependências e licença](https://github.com/radix-ui/primitives/blob/main/packages/react/select/package.json)

## 2 · JSONata

- **Finalidade e ganho**. Consultar, transformar e compor objetos JSON. Útil para modelos complexos com coleções. O caso prioritário requer extrair uma sequência, compor texto e procurar uma chave.
- **Compatibilidade e custo**. Implementação JavaScript utilizável no Node e no navegador. Acrescenta parser, avaliador, semântica própria, processamento assíncrono e intermediários. Mesmo compilando uma vez, expansão de coleções e recursão podem dominar tempo e memória. Um segundo avaliador também dificulta explicar cada dependência ao usuário.
- **Segurança e manutenção**. MIT. A linguagem admite funções e recursão. Limites do avaliador não substituem um contrato restrito. Não aceitar expressões importadas, acesso ao objeto de sessão, extensões do host ou avaliação de texto vindo do Hub.
- **Alternativa e decisão**. Operações fechadas em Parts, valuesFor e prepare, validadas no cliente e no servidor. Descartar nesta etapa. Não acrescentar JSONata e JMESPath para resolver o mesmo problema. [Linguagem](https://docs.jsonata.org/programming) · [Integração e limites](https://docs.jsonata.org/embedding-extending) · [Pacote MIT](https://github.com/jsonata-js/jsonata/blob/master/package.json)

## 3 · Rete.js Engine

- **Finalidade e ganho**. Dataflow resolve dependências de entradas e reutiliza saídas em cache. Control Flow encaminha a execução por portas escolhidas. A distinção modela bem extrair → consultar e a decisão encontrado/ausente.
- **Compatibilidade e custo**. O pacote rete-engine requer rete como peer. Preservar a UI seria possível com adaptador, mas seria necessário sincronizar grafo, IDs, conexões, invalidação, cache e rastros com o modelo atual. Há custo de objetos e execução assíncrona adicional. A biblioteca não resolve a persistência de vínculos CodeMirror ou a concorrência de autosave.
- **Segurança e manutenção**. MIT para rete-engine. Registrar apenas processadores internos, sem plugins fornecidos pelo usuário. Cache exige invalidação quando muda uma dependência. Não permitir que uma leitura force a execução de um ramo ignorado ou de uma operação com efeito.
- **Alternativa e decisão**. Manter o percurso de controle existente. Durante a validação, calcular disponibilidade por caminho. Em execução ler portas já produzidas em mapa por evento. Resolver sob demanda apenas cálculos puros. Reaproveitar os conceitos, dispensar a dependência. Reavaliar se surgirem grafos independentes com avaliação incremental mensuravelmente custosa. [Dataflow](https://retejs.org/docs/guides/processing/dataflow/) · [Control Flow](https://retejs.org/docs/guides/processing/control-flow/) · [Pacote e peer](https://github.com/retejs/engine/blob/main/package.json)

## 4 · XState

- **Finalidade e ganho**. Máquinas e atores representam interrupção, cancelamento, confirmação e retomada. Permitem explicitar transições proibidas, especialmente com múltiplos processos simultâneos.
- **Compatibilidade e custo**. Núcleo JS/TS local, integração React opcional. Runtime adicional, assinaturas, snapshots e manutenção de uma máquina em paralelo com attendanceSession. Um ator por nó ou por rascunho ocioso aumentaria custo sem benefício no fluxo proposto.
- **Segurança e manutenção**. MIT para xstate. Restaurar um snapshot exige versionamento e revalidar dono, sessão e revisão. Cancelar a máquina não desfaz uma escrita já aceita no servidor. Efeitos externos precisam suportar cancelamento e idempotência.
- **Alternativa e decisão**. Estado local explícito ocioso → calculando → aguardando confirmação → aplicado, cancelado ou falhou. Usar AbortController na leitura compatível e geração para invalidar resultados, inclusive depois de fechar. Entre atalho e digitação persiste apenas contexto. Adiar até existir necessidade comprovada de processos longos retomáveis. [Atores](https://stately.ai/docs/actors) · [Persistência](https://stately.ai/docs/persistence) · [Licença](https://github.com/statelyai/xstate)

## 5 · JMESPath

- **Finalidade e ganho**. Projetar, filtrar e selecionar estruturas JSON. Poderia ajudar em resultados de consultas aninhados com listas. O Hub atual oferece registros planos com id, kind, command, title e text.
- **Compatibilidade e custo**. jmespath.js funciona em JavaScript e o manifesto consultado não declara dependências de execução. Ainda acrescentaria parser, avaliador e convenções de null. Filtros percorrem coleções e projeções podem alocar listas intermediárias. Pouco ganho em seis campos e portas conhecidas.
- **Segurança e manutenção**. Apache-2.0. Preservar licença e avisos aplicáveis. Mesmo uma linguagem de consulta limitada pode revelar propriedades indevidas se receber um objeto amplo. Restringir os dados antes da consulta e distinguir ausência de valor nulo.
- **Alternativa e decisão**. Seletor de portas tipadas e projeção de propriedades autorizadas por esquema, sem caminhos livres. Adiar até haver payloads aninhados relevantes. Não usar para extrair códigos de texto. [Especificação](https://jmespath.org/specification.html) · [Manifesto](https://github.com/jmespath/jmespath.js/blob/master/package.json)

## 6 · RE2

- **Finalidade e ganho**. Reconhecimento de padrões com tempo linear no comprimento da entrada para padrão fixo. Limita o risco de retrocesso excessivo se padrões personalizados forem realmente necessários. Não suporta todos os recursos de RegExp, como retroreferências e lookaround.
- **Compatibilidade e custo**. re2 no Node é nativo. Validar disponibilidade de binário para Node 24, Alpine/musl e arquitetura, build e empacotamento no estágio final. Não funciona diretamente no navegador. re2-wasm adicionaria artefato WASM, inicialização, memória linear, testes de CSP e paridade de Unicode. Requisições ao backend apenas para prévia prejudicariam o simulador local.
- **Segurança e manutenção**. RE2 e binding node-re2 sob BSD-3-Clause, re2-wasm sob Apache-2.0. Limitar comprimento de padrão, entrada, capturas, quantidade de resultados, compilação e expansão. Sem fallback automático para RegExp nativa de padrão livre. Não relaxar CSP.
- **Alternativa e decisão**. Métodos de extração predefinidos e delimitadores literais no primeiro ciclo. Se houver demanda por regex, comparar uma única implementação restrita compatível com ambas as camadas antes de liberar. [RE2](https://github.com/google/re2) · [Node](https://github.com/uhop/node-re2/blob/master/package.json) · [WASM](https://github.com/google/re2-wasm/blob/main/package.json)

## 7 · fast-check

- **Finalidade e ganho**. Gerar combinações de grafos, Unicode, deslocamentos e eventos concorrentes. Reduzir contraexemplos e reproduzir falhas por semente e caminho. Especialmente útil para interações que exemplos manuais não cobrem.
- **Compatibilidade e custo**. Integrar com node:test em JavaScript ou TypeScript como devDependency, sem novo executor. Custo em CI proporcional aos casos e à redução de falhas. Manter geradores limitados e separar campanhas longas dos testes rápidos. Zero import nos componentes ou na imagem final.
- **Segurança e manutenção**. MIT. Apenas dados sintéticos, sem segredos em sementes ou logs. Fixar versões, auditar transitivas e transformar falhas reduzidas em regressões permanentes.
- **Alternativa e decisão**. Os laços determinísticos desta auditoria já dão cobertura parcial. Recomendo adoção posterior pelo ganho de redução automática. Propriedades prioritárias incluem nenhum efeito após falha, nenhuma leitura de ramo não tomado, literal preservado após edição, resposta tardia descartada e snapshot estável. [Introdução](https://fast-check.dev/docs/introduction/) · [Projeto e licença](https://github.com/dubzzz/fast-check)

## 8 · TypeScript

- **Finalidade e ganho**. Uniões discriminadas para fonte, nó, tipo de porta, erro e resultado. Exigir tratamento exaustivo de ausente, ambíguo e falha. Tornar explícito que identificador textual não é número.
- **Compatibilidade e custo**. Começar por JSDoc e tipos dos contratos. Depois, allowJs e verificação restrita aos novos arquivos, strict para o núcleo novo, tsc --noEmit em CI. Vite transpila sem checagem completa. Planejar emissão JS única compatível com import ESM e consumo do backend antes de mover implementações. Não exigir compilador no servidor nem converter todo o React.
- **Segurança e manutenção**. Apache-2.0. Tipos se apagam na compilação. Validar sempre JSON, metadados e parâmetros em runtime com os guardas existentes e Zod onde disponível. Compilador e tipos aumentam instalação de desenvolvimento e uso de memória no CI. Contratos apenas de tipo não acrescentam JS ao bundle. Evitar duas fontes divergentes de contrato.
- **Alternativa e decisão**. JSDoc com validação atual enquanto não houver aprovação. Recomendo adoção gradual após fechar os tipos de porta. Não alterar o build do backend que usa npm ci --omit=dev sem definir onde gerar os artefatos. [allowJs](https://www.typescriptlang.org/tsconfig/allowJs.html) · [Vite](https://vite.dev/guide/features.html) · [Licença](https://github.com/microsoft/TypeScript)

## Validação para uma decisão posterior

1. Registrar baseline da mesma revisão, lockfile e máquina com build de produção. Comparar por candidato isolado bytes JS/CSS/WASM brutos e gzip por rota, dependências diretas e transitivas, tempo de build, tamanho da imagem e pico de memória. Ferramentas de desenvolvimento não devem aparecer nos chunks de produção.
2. Com fixtures de 1, 10 e 50 nós, variar o catálogo sintético e medir mediana e p95 de preparação, memória, renderizações e chamadas ao Hub. Separar primeira abertura de confirmação repetida. Aceitar zero consultas durante digitação, nenhuma entrega obsoleta e simulação sem efeitos.
3. Validar Radix isoladamente em modal com CodeMirror, menus sobrepostos, foco, tema escuro, teclado e leitor de tela. Preservar o canvas e atalhos. Rejeitar candidato que exija alterar isolamento, acesso de rede, CSP ou configuração de banco.
4. Reavaliar a necessidade de cada runtime somente diante de um requisito sem cobertura e de medidas reproduzíveis. Nenhum teste atual demonstra a necessidade de substituir o motor.
