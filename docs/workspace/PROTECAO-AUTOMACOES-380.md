# DeskHub 3.8.0 | Proteção do motor de automações

Candidata isolada em codex/workspace-3.8.0. O servidor em uso continua na instalação anterior. Nenhuma migration, serviço permanente, dependência adicional ou publicação.

## Etapas e impacto

1. **Contrato**. A política limits fica em frontend/src/automation/engine.js e na cópia de distribuição backend/src/lib/engine.mjs conferida por teste. Canvas.jsx desenha as conexões em SVG próprio. O canvas e o formato dos blocos antigos foram mantidos. A indicação de React Flow da auditoria anterior estava incorreta.
2. **Execução**. run.js usa um gerador para compartilhar o mesmo caminho entre preparação síncrona de teste, simulação e execução real. O evento recebe um Budget e uma geração local. Uma mesma execução atravessa todos os fluxos daquele gatilho. As portas ficam em Map por fluxo. Os valores calculados são reaproveitados até uma mudança no formulário ou nos vínculos. Cada saída é validada antes da publicação. O formulário é privado até a aplicação final. Uma confirmação humana abre nova etapa. Não há despacho de gatilhos pelo próprio motor.
3. **Admissão**. O POST autenticado /api/studio/runtime/start emite uma concessão aleatória, vinculada à sessão, usuário e UUID do atendimento ou rascunho. O token não é gravado no rascunho. O servidor verifica titularidade, estado, tipo e a revisão xmin da linha quando disponível. O autosave identificado pela mesma sessão e pelo mesmo editor pode avançar a revisão da mesma concessão. Após esperar e antes de aplicar, verify exige a geração válida, a revisão da ficha e a versão do Studio. Ao trocar de aba ou minimizar, o contexto continua vivo. Alterar o formulário, fechar a ficha, finalizar ou perder a sessão invalida a execução. A gravação continua usando verificação de base, separada do sinal que cancela o motor.
4. **Recursos**. O Studio completo continua no editor. O executor recebe configurações e vínculos, metadados dos demais fluxos e itens estáticos do Hub em lote. O comando dinâmico busca até dois registros para identificar duplicidade. O cache vale apenas para a execução. Recarregar a definição ou iniciar outro evento refaz a leitura. Não foram criados índices sem evidência de benefício. As consultas usam transações curtas com limites locais. A conexão é devolvida antes da espera. Não há garantia de interrupção imediata de SQL pelo Prisma. O servidor conserva a vaga até a operação encerrar e descarta a resposta obsoleta.
5. **Aguardar**. Em Configurações → Automações e Hub → Dados e controle, use Aguardar. Selecione ms, segundos ou minutos. O período deve equivaler a um número inteiro de 1 a 60.000 ms. Confirmação de campo continua sendo outro bloco. O simulador avança um relógio virtual. A duração real pode aumentar com suspensão da aba. O relógio é conferido na retomada. O botão de cancelar fica no cabeçalho do atendimento. Nenhum timer é restaurado com o rascunho.
6. **Diagnóstico**. Segurança e infraestrutura → Motor de automações mostra métricas locais e do servidor separadamente. Até 100 amostras recentes em memória, sem texto de campos ou conteúdos do Hub. O custo por fluxo usa o tempo ativo medido entre blocos, inclui operações assíncronas e exclui a espera deliberada. Não é tempo de CPU. A atividade de servidor mede concessões, inclusive encerramentos e expirações. A suspensão após três estouros de prazo ou orçamento em 60 s dura um minuto e admite reativação local. Ausência de resultado, condição falsa e cancelamento voluntário não suspendem o fluxo.

## Limites em vigor

|Recurso|Regra|
|---|---|
|Estrutura|50 nós por fluxo, 100 passos cumulativos por evento, profundidade 10 de variáveis|
|Tempo|30 s ativos com I/O, 120 s totais e até 60 s por espera. O prazo do servidor é limitado por 30 s mais as esperas autorizadas, até 120 s. O cliente mede o caminho efetivo.|
|Rede|Hub 5 s, API 10 s. Reserva de 15 s para operações externas futuras. O motor não oferece chamada HTTP arbitrária.|
|Concorrência|1 modificadora por ficha, 3 por usuário, até 4 leituras globais. Admissão por processo do backend, sem fila no servidor.|
|Banco|20 consultas lógicas por execução, contando leitura de autenticação e reserva de liberação. Comandos de controle SQL, manutenção de sessão, autosave e finalização são independentes. Aquisição até 1 s, lock 500 ms, statement até 3 s.|
|Volume|2 MiB lógicos cumulativos com UTF-8, sem prometer teto para o heap. Permanecem os limites menores de texto, resultados, metadados e vínculos.|
|Interrupção|Cessão cooperativa entre passos a partir de cerca de 8 ms. Sem retries automáticos de escrita ou leitura. Uma nova tentativa exige novo evento.|
|Recuperação|A interface permite cancelar e reativar. A configuração salva nunca é desativada automaticamente.|

## Medições

Referência em [auditoria](AUDITORIA-AUTOMACOES-380.md). Mesma máquina Windows, Node 22.22.2, dados sintéticos, cinco aquecimentos e 40 iterações por cenário. Havia trabalho de QA em paralelo e a carga do sistema não foi fixada. Cada coluna compara antes → depois. Os tempos do benchmark são do plano local, sem SQL, rede ou React. Não representam a latência de ponta a ponta.

|Cenário|p50 ms|p95 ms|Máx. ms|CPU acumulada ms|Variação bruta do heap em bytes|
|---|---:|---:|---:|---:|---:|
|10 transformações|4,97 → 0,85|7,86 → 2,07|8,46 → 5,18|203 → 78|200480 → 581912|
|25 transformações|9,33 → 1,97|16,40 → 4,19|18,47 → 7,03|469 → 94|1449024 → 2002832|
|50 transformações|25,18 → 11,33|40,25 → 16,45|42,18 → 24,07|1281 → 641|2443344 → 3070712|
|50 com 1.700 caracteres|26,04 → 6,02|35,11 → 12,62|43,52 → 15,62|1125 → 406|1810536 → 3942984|
|50 buscas locais, mil itens|16,98 → 1,55|100,06 → 2,22|122,31 → 3,10|875 → 62|5446232 → 3653344|

O fluxo de 100 blocos foi recusado. Dois fluxos de 50 passaram e o passo 101 foi barrado. A cadeia de 50 transformações com 3.000 caracteres foi interrompida. A validação de bytes aumentou a alocação bruta em quatro cenários. Em seis lotes de 500 cancelamentos com coleta explícita, o heap medido foi 8.881.168, 8.880.144, 8.892.576, 8.919.160, 8.927.104 e 8.940.616 bytes. Diferença de 59.448 bytes entre primeiro e último lote. Nenhum timer residual no ensaio e zero listeners de abort nos sinais inspecionados. Isso não prova ausência de vazamentos de longa duração.

PostgreSQL descartável com mais de três mil mensagens sintéticas e pool explícito de oito conexões. Quatro leituras bloqueadas simultâneas foram observadas em pg_stat_activity. O excesso recebeu 429. Leitura autenticada, gravação e finalização somaram 63,0 ms nesse intervalo. O bloqueio intencional separado foi interrompido em 520 ms incluindo HTTP. Foram observadas 290 instruções pelo Prisma no cenário completo, inclusive comandos de controle, monitoramento e esperas de QA. Mediana 0 ms na resolução do Prisma, p95 9 ms, máximo 501 ms. Atraso máximo amostrado do Event Loop de 28,9 ms. A sessão seguinte recebeu nova concessão após 30,5 s e a anterior foi recusada. Não havia linha de base histórica equivalente de pool, Event Loop ou edição.

No Chromium, em uma execução isolada, sete caracteres no CodeMirror e dois quadros de renderização consumiram 158,6 ms incluindo o protocolo de automação. Nenhuma tarefa longa foi observada no intervalo instrumentado. No Firefox o mesmo procedimento levou 319,0 ms. A API de tarefas longas não estava disponível nesse navegador. Não extrapolar esses tempos para atraso de uma tecla individual.

[Configuração de Aguardar](evidencias/protecao/380-aguardar.png) · [Espera em curso](evidencias/protecao/380-espera.png)

## Conferência para homologação

O banco de QA foi criado em memória, com nome deskhub_test e acesso apenas por loopback. A migration já existente da Deep Search foi aplicada apenas nessa instância após a preparação do schema. Não executar os testes de integração contra o banco do operador.

- Em frontend, rodar npm test, npm run typecheck, npm run lint, npm run build e node --expose-gc tests/automation-budget.bench.mjs.
- Em backend, com credenciais exclusivamente de QA, CHROME_BIN, FIREFOX_BIN e PW_QA do adaptador local, executar node --test --test-concurrency=1 tests/runtime.test.js tests/dynamic370.test.js tests/search.test.js tests/studio360.test.js tests/workspace380.test.js. QA_EXPIRY=1 inclui o ensaio de expiração real. EVIDENCE define a pasta das capturas com dados fictícios.
- Na homologação manual, abrir uma ficha de teste e configurar Aguardar antes de uma ação que preenche um campo vazio. Cancelar, editar, minimizar e restaurar. Em outra sessão, tentar executar sobre a mesma ficha. Conferir o resultado e o status em Segurança e infraestrutura.
- Antes de instalar, registrar IDs das imagens, versão, espaço disponível e saúde do frontend, backend, PostgreSQL, analisador e HTTPS 5173. Validar backup criptografado com restauração isolada. Não alterar o volume, papéis, certificados, portas ou arquivos locais de credenciais. Conferir se o Compose usa o contexto desta candidata.
- Coordenar janela sem atendimentos em edição. Construir backend e frontend separados, manter imagem anterior por ID, trocar apenas esses dois serviços com --no-deps e --wait. Conferir health, TLS com a raiz confiável, login, consulta, autosave, finalização e um fluxo sintético antes de autorizar uso. Não há migration nova.
- Reversão antes de salvar blocos novos consiste em repor as duas imagens anteriores e validar saúde e TLS. A versão anterior desconhece delay. Para voltar depois de criar fluxos com espera, preservar primeiro as configurações e remover o bloco dos rascunhos e versões ativas usando a versão nova, mediante decisão do operador. Não restaurar o banco por cima de registros recentes. Não usar down -v ou reset.

## Arquivos da evolução

- Motor em frontend/src/automation/engine.js, run.js, budget.js, runtime.js e useAutomation.js.
- Interface em frontend/src/automation/Builder.jsx, Canvas.jsx, Controls.jsx, Simulator.jsx, RunStatus.jsx, AutomationHealth.jsx e studio.css. Integração em frontend/src/Attendances.jsx, SecurityPanel.jsx, lib/api.js, lib/attendanceSession.js e lib/reconcile.js.
- API em backend/src/lib/engine.mjs, lib/withDailyNumber.js, routers/automationRuntime.js, routers/studio.js e controllers/AttendanceController.js.
- Ensaios em frontend/tests/resource.test.js, frontend/tests/automation-budget.bench.mjs, backend/tests/runtime.test.js, backend/tests/dynamic370.test.js e backend/tests/studio360.test.js. Evidências em docs/workspace/evidencias/protecao.

## Limitações e pontos de acompanhamento

- Uma única instância de Node coordena concessões e vagas. Não replicar esse servidor sem coordenação compartilhada. O token é efêmero e expira mesmo se o cliente desaparecer. Um pedido de liberação perdido pode deixar a ficha ocupada até o prazo. Não há geração persistente em PostgreSQL. A proteção das gravações normais continua baseada em comparação com a ficha original. A verificação de concessão e a alteração de estado do React não são uma única transação SQL.
- A pausa de falhas é por contexto de navegador e sessão. Não é um bloqueio permanente da conta. A política não acrescenta fila de espera global. Uma leitura recusada pode ser refeita pelo operador. As métricas são amostras em memória. Não incluem dados de clientes.
- O catálogo normal dos editores de atendimento ainda existe para inserção manual. A resposta de execução pode incluir os modelos e vínculos salvos na configuração, sem carregar as quatro tabelas completas do Hub. A busca usa normalização de acentos e espaço em PostgreSQL. O cache dura até o fim do evento. Não há invalidação direta por alterações de terceiros em uma mensagem já lida durante a mesma execução. Verificar o plano de consulta antes de propor índices para catálogos de produção.
- O agendamento é cooperativo. O limite de 8 ms não permite interromper uma única operação síncrona em curso. O orçamento lógico não inclui DOM, armazenamento interno do navegador ou o heap inteiro. A medição não justifica criar um worker por bloco.
- O dimensionamento automático de conexões é uma aproximação quando connection_limit não foi informado. Homologar com a capacidade real antes de ampliar concorrência. Não se mediu o ambiente operacional. Testes em Windows com navegadores automatizados não substituem o teste humano em outros dispositivos.

## Verificação final em ambiente descartável

- Frontend com 66 testes aprovados, lint, verificação de tipos e build concluídos. O build avisa sobre chunks acima de 500 kB.
- Integração com 9 de 9 testes aprovados em 325,5 s, sem exclusões. Cobertura de admissão e expiração, Deep Search, contrato, automações, Studio e Workspace. Em validação adicional no Chromium e Firefox, finalizar durante Aguardar manteve a ficha finalizada no PostgreSQL sem a alteração do bloco seguinte. A concessão vencida foi recusada após outra sessão assumir a ficha.
- EXPLAIN ANALYZE da procura normalizada por comando em tabela temporária com 3.000 itens sintéticos no PostgreSQL 16 registrou Seq Scan, 2.999 linhas descartadas, 64 blocos locais em cache, planejamento de 0,166 ms e execução de 2,544 ms. Essa amostra não indica necessidade imediata de migration. Reavaliar com catálogos maiores se a latência crescer.
