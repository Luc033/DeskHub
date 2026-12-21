# DeskHub 3.8.1 | Auditoria e homologação
Base v3.8.0, commit 622d6c7. Os relatórios AUDITORIA-AUTOMACOES-380 e PROTECAO-AUTOMACOES-380 descrevem etapas diferentes. Prevalece o código. Caminhos de execução em frontend/src/automation e backend/src/routers.

## Matriz antes da alteração

|Seções|Classificação|Evidência e decisão|
|---|---|---|
|1–2|Já implementado e validado|Canvas.jsx usa SVG. Workspace, Aguardar e automações passaram no Actions 50713965644. Preservar.|
|3|Já implementado e validado|engine.js e engine.mjs, budget.js, runtime.js e automationRuntime.js. Quadro abaixo.|
|4|Parcial|useAutomation.execute filtra duplicidade e 400 ms localmente. Falta limitar disparos curtos no servidor.|
|5|Parcial|run.js aplica plano privado e attendanceSession usa UUID, base e fila. Falta separar resposta de escrita desconhecida e reenvio.|
|6–7|Parcial|automationRuntime verifica sessão, titularidade, revisão e token em Map efêmero. Faltam contrato explícito e testes de reinício. Coordenação distribuída desnecessária.|
|8|Implementado, testes insuficientes|read limita pool e transação. runtime.test.js mede SQL agregado. Separar custo por operação.|
|9–10|Implementado, testes insuficientes|automation-budget.bench.mjs mede heap bruto. dynamic370 e workspace380 medem quadros, não retenção longa.|
|11|Parcial|engine.js valida grafos e tamanhos, run.js usa busca literal escapada. Conferir expansão antes de alocar.|
|12|Já implementado e validado em QA|delayMs, pause, Budget e verify. resource.test.js cobre relógio simulado. Suspensão física pendente.|
|13|Ausente|AutomationHealth.jsx apenas lê métricas. Criar controle administrativo global na seção existente.|
|14|Parcial|runtime.js limita 100 chaves de sessão e fluxo, três falhas em 60 s. Rever atribuição e retenção.|
|15|Parcial|App.jsx importa Settings e LeitorNfe no início. Medir divisão sem adiar Atendimentos.|
|16–17|Parcial|library devolve version 1 e metrics agrega 100 amostras. Falta negociação do protocolo e contagem de recusas.|
|18–20|Implementado, testes insuficientes|runtime.test.js, studio360 e workspace380 usam sessões de QA. Faltam reinício e homologação física.|
|21–23|Restrições e entrega|Sem necessidade de nova infraestrutura permanente, migration ou dependência.|
|Exclusão|Parcial|confirmDelete usa marcador de presença como bloqueio. useWorkspace renova esse marcador mesmo sem alteração. Proteger rascunhos e revisões reais.|

## Limites mantidos

O navegador valida 50 nós por fluxo, profundidade de variáveis 10 e 100 passos por evento, 30 s ativos, 120 s totais, 1 a 60000 ms por espera, 2 MiB cumulativos lógicos, 5 s Hub e 10 s API. O servidor valida configurações, restringe concessões a uma por ficha e três por usuário, até quatro leituras reservando uma conexão, 20 consultas lógicas, 2 MiB de respostas cumulativas, até 120 s de concessão conforme esperas e 30 s de operações de banco. Aquisição de 1 s, bloqueio 500 ms e comando 3 s. Sem repetição automática no motor. 15 s externos são reserva sem chamada HTTP arbitrária. A validação de grafo e espera também ocorre ao salvar a configuração. CPU e passos locais não são mensuráveis pelo servidor.

## Alterações e validação

- Em automationRuntime.js a mesma admissão passa a validar o protocolo 2, o UUID do evento, até 8 KiB no corpo serializado e a autorização final única. runtime.js, useAutomation.js e RunStatus.jsx diferenciam protocolo incompatível, duplicidade, frequência e pausa. O formato dos fluxos continua 1. Navegadores antigos precisam recarregar. As verificações intermediárias de revisão continuam permitidas. O cache de eventos em memória expira após 120 s. O controle de versão final continua no banco. Não há garantia de entrega exatamente uma vez entre processos.
- Janela móvel de 10 s para start e load, sem fila. Até 240 no processo, 80 por conta, 32 por ficha e 24 por ficha e gatilho interativo ou 16 nos demais. Permite restaurar 20 abas distintas. runtime.test.js verificou 24 execuções manuais sequenciais com liberação e recusa da 25ª. A identificação de gesto pelo cliente não concede privilégios. Os tetos de ficha, conta e processo sempre se aplicam. Reavaliar com uso real.
- [Controle administrativo no painel](evidencias/381/381-pausa.png). AutomationHealth.jsx usa as permissões existentes. A suspensão invalida as concessões inclusive de outros dispositivos. Na janela do administrador, também sinaliza cancelamento imediato. Outra janela pode exibir a espera até verificar a concessão. A chave é temporária e inicia habilitada ao reiniciar. Reinício invalida tokens anteriores. Uma única instância de API é obrigatória. Sem reexecução de eventos. O bloqueio local por falhas tem até três marcas por chave, 100 chaves, por sessão e fluxo. Não contabiliza cancelamento comum.
- Attendances.jsx, useWorkspace.js e AttendanceController.js conferem dados pendentes, confirmação e revisão SQL. A presença isolada não bloqueia. A aba correspondente é retirada após sucesso. Se a resposta se perder, apenas as fichas abertas confirmadas ausentes são retiradas. Outros navegadores podem precisar atualizar a lista. attendanceSession.js consulta antes de regravar após resposta incerta. Dados divergentes permanecem para revisão. engine.js, engine.mjs e run.js verificam comprimento antes da concatenação. dataflow.ts já limita substituição antes de juntar os trechos. Sem regex livre.
- Ensaios em draft.test.js, runtime.test.js, restart381.test.js, dynamic370.test.js, studio360.test.js, kpi.test.js e ui351.test.js. O processo de QA foi reiniciado com a mesma sessão. O token anterior foi recusado para consulta e aplicação. Duas sessões também testaram expiração real de 30,5 s. A suíte de nove integrações passou em Chromium e Firefox com PostgreSQL descartável. Testes de exclusão usam exclusivamente dados fictícios.

## Medições locais

Windows, Node 22.22.2, mesma máquina, cinco aquecimentos e 40 amostras por rodada. Mediana do p95 em três pares alternados. Investigar piora superior a 20% e 1 ms em relação à base pareada. Não afirmar significância estatística.

|Operação|Referência publicada em ms|3.8.0 repetida|3.8.1|
|---|---:|---:|---:|
|10 transformações|2,07|1,21|1,05|
|25 transformações|4,19|3,14|2,32|
|50 transformações|16,45|10,46|9,96|
|50 buscas locais em mil itens|2,22|3,38|2,32|

Com QA_SOAK=1 e node --expose-gc tests/automation-budget.bench.mjs em frontend, oito lotes de cem execuções por cenário, cinco cenários. Pico amostrado de 16,61 MB adicionais nas buscas e retenção entre primeiro e último lote de 15.608 bytes após GC. Nos outros quatro cenários, diferenças de +241.640, +3.472, −2.168 e +14.920 bytes. Três mil cancelamentos sem timers residuais ou ouvintes de abort inspecionados. Retenção de 74.952 bytes entre lotes. Há alocação transitória, sem prova de vazamento ou de ausência de vazamentos em turnos longos.

Chromium com 5, 10 e 20 abas apresentou duas instâncias de editor visíveis, 53,0, 38,1 e 47,5 ms por troca incluindo dois quadros e heap de 12,9, 19,2 e 22,0 MB. Firefox registrou 281,6, 263,6 e 295,0 ms. Investigar a diferença em hardware cliente. Sete caracteres e dois quadros no CodeMirror consumiram 124,5 ms e 269,1 ms respectivamente. Nove lotes de mutações do formulário em cada cenário, não contagem exata de renderizações React. No Chromium, 95,9 ms acumulados de tarefas, nenhuma tarefa longa na amostra. Firefox sem essa telemetria.

Prisma registrou dez instruções em um início com resposta JSON de 236 bytes. No cenário com pool oito e temporização de expiração, 617 comandos contando QA, transações e autenticação, p50 1 ms, p95 9 ms e máximo 501 ms. Máximo lógico observado 19. Com quatro leituras bloqueadas, leitura autenticada, salvamento e finalização em 56,6 ms. Bloqueio separado interrompido em 516,9 ms. Atraso máximo do loop de eventos 57,1 ms. Métricas do painel agregam transação e aquisição, sem isolar tempo do pool.

App.jsx adia Recharts via KPI, Tiptap e ProseMirror via Anotações, Configurações e Leitor NF-e. JS inicial de 1886,56 para aproximadamente 820 kB, gzip de 561,51 para 258,11 kB. Sob demanda, bruto/gzip em kB, KPI 398,68/113,12, Anotações 439,38/135,79, Leitor 144,09/28,78, Configurações 86,22/27,85, Studio 120,49/40,90. React e CodeMirror permanecem no início para abrir atendimentos. Aviso de 500 kB mantido. Transferência e parsing reais dependem de cache e dispositivo.

## Operação

Candidata à homologação. Validar backup cifrado por restauração isolada, reservar as imagens 3.8.0, conferir disco e trocar só frontend e backend juntos. Não há mudança de schema. Confirmar saúde, versão, login, autosave, exclusão de dados fictícios, suspensão e reativação. No servidor e em outro dispositivo autorizado testar HTTPS 5173 com a raiz instalada, Chromium e Firefox, zoom de 80% a 150%, claro e escuro, abas simultâneas, perda e retorno de rede. Para reverter, reaplicar apenas as imagens 3.8.0 com o Compose anterior e recarregar as páginas. Não restaurar sobre dados novos.

Não foram ensaiados reinício do Docker operacional, suspensão física, navegação em outro computador da LAN, retenção por um turno inteiro ou profiling exato de renderizações React. Os testes de processo e sessões em loopback não substituem esses cenários.
