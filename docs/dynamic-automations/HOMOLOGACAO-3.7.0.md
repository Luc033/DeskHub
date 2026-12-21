# DeskHub 3.7.0 · Candidata local de Dynamic Automations

A cópia de homologação fica em `.worktrees/370` na branch `codex/dynamic-3.7.0`. A base é a árvore de trabalho da 3.6.1, incluindo mudanças locais. O HEAD por si só não contém a candidata. A aplicação operacional continua separada. Não executar o Compose operacional a partir desta árvore durante a homologação.

## Roteiro de demonstração

1. Em Configurações → Automações e Hub → Variáveis, criar duas definições com nomes de uso `codigo_rejeicao` e `resolucao_rejeicao`. Informar nomes amigáveis e escolher **Resultado vinculado ao atendimento**. Apenas as definições ficam no cadastro do usuário.
2. Em Mensagens, criar o modelo. Inserir os dois tokens pelo seletor de variáveis. Digitar chaves sem vincular preserva texto literal. Exemplo de composição:

   > Olá, tudo bem?
   >
   > Conforme conversamos, verificamos que a nota fiscal apresentou a rejeição {{codigo_rejeicao}}.
   >
   > Orientação realizada:
   >
   > {{resolucao_rejeicao}}
   >
   > Se precisar de qualquer coisa, estamos à disposição!

3. Cadastrar duas mensagens de teste, comandos `rejeicao-528` e `rejeicao-539`, com textos distintos. Em Descrições cadastrar o atalho ativo `rejeição XXX em NF-e`.
4. Em Automações, escolher **Orientação dinâmica** após criar as duas variáveis. No início conferir o atalho. Na primeira ação selecionar a mensagem base no Hub. Confirmar que o bloco de extração publica em codigo_rejeicao e o de consulta em resolucao_rejeicao. O nome da porta local pode ser diferente da variável vinculada. Se o atalho tiver outra redação, revisar os delimitadores, incluindo espaços e caixa.
5. Validar e testar. No campo da confirmação do simulador informar a descrição inteira `rejeição 528 em NF-e`. Expandir uma etapa para conferir os dados. Salvar e ativar. O simulador usa a biblioteca já carregada e não grava nem copia.
6. Em um atendimento novo, escolher o atalho. O foco seleciona XXX. Digitar 528 e sair do campo com Tab. Conferir a prévia do token e copiar a Tratativa. Adicionar texto fora dos vínculos. Trocar 528 por 539 e confirmar novamente. O texto manual continua no lugar. Códigos adicionais dependem somente de mensagens com o comando correspondente.
7. Testar um código ausente. A projeção anterior fica indisponível. Corrigir a origem ou o catálogo e usar Recalcular. A ação Desvincular materializa o que estiver disponível e retira o contexto após confirmação. Uma edição sobre o próprio token remove o vínculo tocado. Uma edição posterior impede desfazer por cima dela.
8. Reabrir o rascunho e confirmar a continuidade. Finalizar congela a projeção. Enter no formulário não finaliza implicitamente.

## Contratos e limites

- O canvas SVG continua editando o grafo. Arestas next, no e cases determinam o percurso. Referências de dados usam ID de bloco e porta. O validador exige que o produtor seja percorrido em todos os caminhos até o consumidor no mesmo evento. Não há avaliação de expressões externas.
- O bloco Confirmar alteração encerra a execução e salva o ponto de retomada. No blur de um campo curto alterado, o evento de confirmação monta um novo plano. Campos compatíveis são nome, descrição, CNPJ e ticket. O procedimento pode ser repetido. Há um ponto de confirmação por fluxo e um único contexto dinâmico simultâneo por atendimento nesta candidata.
- Definição e dados continuam nos envelopes existentes de AutomationStudio.configuration e Attendance.automationMeta. O objeto opcional dynamic guarda flow, revision, entry, field, source e values. Valores vinculados contêm id, text e spans. Saídas temporárias ficam no mapa de execução e não na base. A leitura de registros sem dynamic permanece igual. Não há nova migration. Uma versão antiga pode recusar os metadados novos, portanto não usar o banco real para testar ou alternar binários sobre dados v3.7.
- O núcleo TypeScript em dataflow.ts expõe texto, presença booleana, ID e comando. Valores são projetados como texto na composição, inclusive true/false. O bloco Transformar trabalha com concatenação, recorte de espaços, caixa, primeiro termo, dígitos e substituição literal. Posições de fatia são contadas a partir de 1 por ponto de código. O motor não oferece linguagem de expressão ou regex livre.
- A consulta usa o catálogo autorizado do Studio, por entidade e ID ou igualdade de chave normalizada por NFD, remoção de marcas, minúsculas e trim. Não usa ranking de busca. Zeros permanecem. Ausência obrigatória, ambiguidade, ID excluído e falha de comunicação não aplicam propostas parciais. A ausência opcional pode publicar o valor alternativo. Resultado do Hub com vínculo direto a outro slot dinâmico é rejeitado para evitar recursão.
- A troca de um campo monitorado invalida a projeção anterior. Sessão, sequência de pedidos, identidade do formulário e revisão da definição protegem o retorno. O usuário deve resolver ou desvincular um contexto pendente antes de finalizar. Dados já finalizados usam snapshot.
- Máximo de 50 blocos por fluxo, 100 passos, 20 casos, 40 partes, 100 mil caracteres por saída e 900 mil no metadado. Não há processo de espera, novo serviço ou banco adicional de aplicação.

## Dependências e custo

React 19 e Vite existentes. TypeScript 5.9.3 (Apache-2.0) e fast-check 4.11.1 (MIT) são dependências de desenvolvimento. Radix Select 2.5.1 (MIT) suporta React 19 e fica no Studio carregado sob demanda. Picker mantém a pesquisa do Hub. Os manifestos e o lockfile da candidata fixam as versões. O build intermediário antes de integrar os novos controles apresentou Studio de 11,49 kB gzip. O build de homologação apresentou cerca de 47,17 kB gzip. A diferença inclui os novos painéis e a biblioteca. O bundle principal segue acima do aviso de 500 kB do Vite. Não houve mudança no limiar. Sem React Flow, Rete.js, XState, RE2, JSONata ou JMESPath.

## Validação

Na pasta frontend, executar `npm run typecheck`, `npm test`, `npm run lint` e `npm run build`. A suíte de propriedades usa 200 exemplos e semente 370. Os testes de navegador usam o build, dados sintéticos e um PostgreSQL descartável no loopback com nome deskhub_test. Não apontar DATABASE_URL para um banco de uso. No backend, executar as migrations existentes contra a base descartável e rodar `node --test --test-concurrency=1 tests/dynamic370.test.js tests/studio360.test.js`. Definir CHROME_BIN e FIREFOX_BIN para os navegadores de teste compatíveis com Puppeteer. O adaptador opcional PW_QA aceita o caminho local da instalação Playwright para Firefox. EVIDENCE é o diretório de captura. As sessões de teste são sintéticas. A área de transferência é instrumentada para validar o texto sem alterar o clipboard do operador.

[Capturas do navegador](evidencias/galeria.html) · [Auditoria de origem](AUDITORIA.md) · [Decisões sobre tecnologias](TECNOLOGIAS.md)

A homologação local da candidata não representa implantação HTTPS nem teste em máquinas remotas. Após aprovação, planejar backup validado, teste de retorno com dados compatíveis e atualização separada da instalação operacional.

## Registro desta homologação

- Build, lint e checagem de tipos passaram. Foram 56 testes Node no frontend, incluindo propriedades de extração, normalização e conservação de texto manual.
- Os cenários em Chromium e Firefox exercitaram o Studio e o atendimento real com contas de teste. Foram verificados a seleção de XXX, 528 → 539, alteração manual, falha simulada de comunicação, resposta tardia, desfazer, recálculo, persistência, recuperação, duplicidade, ausência, isolamento do Hub e snapshot final. A suíte usa uma definição sintética cadastrada pela API. Não equivale a um ensaio manual de todas as combinações possíveis do construtor.
- Testes adicionais de descrição, histórico e concorrência, Deep Search, editores, consulta cadastral simulada, credenciais e sessões. Verificação de igualdade entre motor distribuído e servidor. A regressão do editor conferiu o destino da inserção dos 20 ícones do Hub com o foco no outro editor.
- PostgreSQL 16 temporário em memória. As migrations existentes passaram na base deskhub_test padrão. Uma segunda tentativa de aplicar as mesmas migrations em schema alternativo falhou. Para a bateria que exige uma configuração de IA inicialmente vazia, o schema alternativo foi preparado diretamente pelo Prisma em ambiente descartável. Não foi criada ou alterada migration. Não há suporte validado para deploy em schema alternativo.
- Abertura de Configurações podia criar a configuração vazia de IA nos testes. O teste novo limpa exclusivamente o registro padrão sem chaves quando ele não existia na preparação. Reexecução em sequência com o teste de isolamento passou.
- A instalação operacional respondeu HTTP 200 em HTTPS na porta 5173 e os quatro serviços permaneceram saudáveis. Não houve implantação da candidata, publicação remota ou validação em outro dispositivo.

Na rodada final conjunta, o Studio no Firefox excedeu o tempo ao localizar a ação de recuperação na central de avisos. A repetição isolada passou sem mudanças. Acompanhar essa intermitência na próxima rodada. A confirmação de 528 e 539 passou nos dois navegadores. A área operacional 3.6.1 não foi substituída.
