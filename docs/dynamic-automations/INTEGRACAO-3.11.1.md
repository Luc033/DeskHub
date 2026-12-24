# Integração do motor de automações 3.11.1

## Histórico e compatibilidade

- Base publicada em [v3.11.0](https://github.com/Luc033/DeskHub/releases/tag/v3.11.0), commit `f218bb189e7ba1bb41293a0a32475da71d2c40bb`. A main remota e a tag foram enviadas atomicamente. Sem implantação.
- Entrega recebida em `fix/3.11.1-automacoes`, commit `b2acf07be2fb6c9ac9842590703f4374a0d359fc` sobre `8fbd044`. Conferidos relatório, 13 arquivos do diff e testes. A worktree de origem ficou intacta.
- Branch `integration/3.11.1-automacoes` aberta na main publicada. Merge com dois pais `29d23124931ab82c35198d29de644237e8e24ffd`. Única interseção em studio360.test.js, sem conflito textual. Preservadas as esperas do menu de atalhos e da recuperação de rascunhos.
- Motores frontend e backend idênticos. Propriedade booleana opcional armazenada na definição do fluxo, marcador freezeFlow opcional nos metadados. A consulta ao Studio é limitada ao usuário da gravação. Sem nova migração, rota pública ou dependência de produção. Sem alteração de cálculo, parser, schema ou catálogo fiscal.
- Manifestos de recursos com esquema 1 aceitam versões 3.10.0, 3.11.0 e 3.11.1. A versão nova é gravada na exportação. Compatibilidade inversa não é presumida. Ver [instalação, uso e retorno](../../RELEASE-3.11.1.md).
- [Actions da base publicada](https://github.com/Luc033/DeskHub/actions/runs/51685866325) interrompido por três falsos positivos generic-api-key. O valor era o caminho XML infNFe/det/prod/vProd. Variáveis locais renomeadas em concurrent311.cjs e export311.cjs. Repetição local do Gitleaks 8.30.1 com o mesmo SHA-256 do workflow, sem exceções. A execução remota permanece com falha. Nenhuma execução remota da 3.11.1 foi solicitada.

## Critérios de negócio e evidências

| Critério | Verificação |
|---|---|
| Publicações | publications.test.js cobre estado legado, dois modos, duas ordens, três atribuições, leitura anterior, valor vazio, resultado original, dependência pendente e ocorrência posterior. |
| Caminhos | Teste da junção com e sem produtor em cada ramo. O caminho ignorado preserva o valor. automation.test.js e dynamic370.test.js cobrem condições, confirmação, limites e interrupção. |
| Hub | hub-results.test.js cobre ausência, alternativa, exclusão, saídas obrigatórias, conflitos no mesmo bloco e reordenação. dynamic370.test.js cobre comando duplicado, falha de comunicação, recálculo, outra aba e isolamento de usuários. |
| Integridade | Ciclos diretos, indiretos, composição, transformação, profundidade e validação pelo servidor. Os dados usados foram sintéticos. |
| Persistência | Testes do Studio, Workspace, histórico, cópia de recurso, autosave, recuperação, finalização e leitura de instantâneo. O Studio permite duplicar blocos e ajustar o canvas à tela. A cópia de fluxo foi exercitada pela transferência de pacote. Não há botões próprios para duplicar o fluxo inteiro ou alternar o editor em tela cheia. |
| Interface | Um switch por fluxo e acionamento por Espaço. Temas claro e escuro. Capturas em 1440×900 e 1280×800, simulação e atendimento a 1680×960. O escopo de acessibilidade automatizada do axe é fiscal. Não inferir aprovação de leitores de tela para o novo switch. |

### Rejeição 539

Atalho → modelo da Tratativa → seleção de XXX → confirmação → extração → comando → consulta com duas saídas. Os testes de motor verificam os valores intermediários e a simulação. O navegador verifica o texto da simulação e o conteúdo copiado no atendimento com acréscimo manual. A cópia neste teste usa um coletor em memória. A área de transferência do navegador foi exercitada separadamente em HTTPS.

| Atualização | Ordem | Extração | Comando | Saída de conteúdo | Código corrente | Resolução |
|---|---|---|---|---|---|---|
| Ativada | Conteúdo primeiro e título primeiro | 539 | rejeicao-539 | Ver 539 | Duplicidade | Ver Duplicidade |
| Desativada | Conteúdo primeiro e título primeiro | 539 | rejeicao-539 | Ver 539 | Duplicidade | Ver 539 |

Galeria local em `report/311/automacoes.html` na worktree de integração. As capturas e os logs locais não são distribuídos no pacote.

## Testes isolados

- PostgreSQL 16 descartável com Prisma validate, generate e migrate deploy. Sem uso de db push. Execução sequencial dos arquivos do backend, perfis distintos para console e pacotes, teste HTTPS separado.
- Frontend com 93 testes aprovados e 32 na repetição focada, já incluídos nos 93. Verificações de tipos do projeto de automações, ESLint e build aprovados. Aviso de tamanho do bundle no Vite. Python com 35 testes aprovados em contêiner sem rede.
- HTTPS inicialmente sem sandbox disponível no contêiner. O perfil oficial de namespaces do Playwright permitiu usar Chromium como usuário sem privilégios e com sandbox. A segunda execução leu a descrição antes da gravação. O ID interno só atesta criação. Agora o teste aguarda o valor efetivamente persistido com prazo de 5 s. Terceira execução aprovada na porta isolada 55173 com OpenSSL, NSS e CA de teste do script oficial, sem ignorar certificados. Validados autenticação, cookie Secure/HttpOnly/SameSite, CSRF, sessões, abas, clipboard, autosave, recuperação e logout. As respostas externas de CEP e normalização são simuladas neste teste.
- Regressão fiscal em Chromium e Firefox, 40 cenários axe sem violações. Download CDP apenas em Chromium. Leitura independente de 45 arquivos em JSON, TXT, CSV, XLSX e PDF, com três recortes e três combinações de conflitos e ilegíveis. Repetidas as sondas dos 1.187 caminhos com a prova XSD da base inalterada. Matriz regenerada sem diferença de conteúdo.
- Um envio síncrono com 100.091 itens excedeu o limite de 120 s e retornou 503. Mantido o limite. O teste denso passou a reproduzir o envio em etapas da interface, conferindo a página 4.000 e o total de 125.113,75. Importação em 177,54 s, consulta em 23,80 s e exportação em 35,20 s. O lote complexo de 1.200 itens completou o percurso em 2,51 s. Consumidores síncronos de lotes grandes continuam sujeitos ao prazo do proxy.

## Desempenho

Medições locais sob carga simultânea, em ms. Não são um SLA ou uma comparação controlada com a versão anterior.

| Ensaio | Amostras | Mediana | p95 |
|---|---:|---:|---:|
| Hub simples | 1.000 | 0,95 | 2,84 |
| Hub múltiplo | 1.000 | 1,12 | 4,86 |
| 50 blocos sobrescrevendo um vínculo | 30 | 40,80 | 89,22 |
| 50 blocos e 50 vínculos | 30 | 31,02 | 48,99 |
| Gravação sem dependências | 25 | 12,33 | 42,78 |
| Gravação com dependências | 25 | 20,72 | 52,10 |
| Finalização sem dependências | 25 | 12,80 | 34,26 |
| Finalização com dependências | 25 | 21,82 | 44,59 |

publications3111.bench.mjs invoca os controladores com banco real descartável na porta 55441. Compara textos de mesmo tamanho e 980 referências com a versão sem marcadores. Houve 50 leituras do Studio em 50 gravações vinculadas e zero nas outras 50. O custo medido inclui validar marcadores e transação, exclui rede HTTP e espera do debounce. RSS ao final de 89,8 MiB. O ensaio de orçamento terminou sem timers residuais. A instrumentação do Chromium observou uma consulta ao Hub por execução medida. Houve variação no tempo de digitação sob carga, sobretudo no Firefox. Sem base controlada para atribuir uma regressão ao motor, não foi introduzido cache de definições.

## Repetições e decisão de integração

- Backend geral com 48 casos, 46 aprovados de primeira. No Firefox, kpi.test.js digitava imediatamente depois de abrir a busca, antes de o campo estar disponível. A repetição aguarda visibilidade. Em ui351.test.js a seleção global por innerText do botão de revisão expirou. A repetição usa o formulário visível de histórico e confere a legenda do botão antes de clicar. Chromium e Firefox passaram nessa repetição. Não houve aumento do prazo dos testes.
- Ao iniciar o segundo perfil houve EPERM na tentativa de substituir a DLL Prisma já carregada. Foi reaproveitado o cliente gerado na mesma worktree. O Prisma confirmou equivalência entre os schemas de origem e gerado com migrate diff, sem diferença. Novo banco migrado do zero. Os 22 testes de console, pacotes e modelos fiscais passaram, inclusive a transferência da configuração desligada para outra conta.
- O teste de concorrência fiscal confirmou isolamento de duas sessões, 100.091 itens e total 125.113,75 em cada uma. O tempo total de cada sessão ficou entre 263 e 264 s. A leitura do ticket da outra sessão foi recusada.
- Não houve alterações de infraestrutura de produção. Não se repetiu a reversão física da 3.11.0 nem toda a galeria histórica. Essas evidências da base permanecem separadas dos resultados desta rodada.
- Evidências locais em `report/311/` incluem test-final.log, focus-final.log, be-5432.log, retry.log, ui.log, be-55431.log, tls3.log, budget.log, hub.log, persist.log, concurrent.json, chromium10.log, firefox10.log, axe.json e firefox/axe.json. Os dois últimos nomes de logs de navegador seguem a convenção da rodada fiscal anterior. Esta execução usou o dist da integração.
- A repetição de kpi.test.js passou com a busca visível. Total consolidado por caso distinto após as correções de teste, sem somar repetições, 71 casos de backend (48 gerais, 22 especiais, 1 HTTPS), 93 do frontend e 35 Python. Os ensaios fiscais de navegador e os benchmarks são adicionais.
- Parecer técnico favorável ao merge local. Sem bloqueador funcional observado nos cenários exercitados. Validação remota da candidata, tag, publicação e implantação ficam separadas desta entrega. A execução de CI da tag anterior não foi substituída.
- As quatro combinações da rejeição foram repetidas até a finalização. Em seguida o teste mudou a mensagem, alterou o switch pelo teclado, salvou a definição, recarregou o Studio e verificou a nova posição. A tratativa e os metadados do atendimento encerrado permaneceram idênticos no PostgreSQL.
- Na repetição focada da rejeição, o intervalo entre digitar o complemento manual e dois quadros variou de 102 a 104 ms no Chromium e de 242 a 394 ms no Firefox. Inclui automação do navegador. Não é latência por tecla.

## Arquivos em relação à 3.11.0

- `CHANGELOG.md`
- `README.md`
- `RELEASE-3.11.1.md`
- `backend/package-lock.json`
- `backend/package.json`
- `backend/src/controllers/AttendanceController.js`
- `backend/src/lib/attendanceMeta.js`
- `backend/src/lib/engine.mjs`
- `backend/src/resources/transfer.js`
- `backend/src/routers/studio.js`
- `backend/tests/concurrent311.cjs`
- `backend/tests/dynamic370.test.js`
- `backend/tests/export311.cjs`
- `backend/tests/kpi.test.js`
- `backend/tests/publications3111.bench.mjs`
- `backend/tests/resources310.test.js`
- `backend/tests/studio360.test.js`
- `backend/tests/tls.test.js`
- `backend/tests/ui351.test.js`
- `docs/dynamic-automations/INTEGRACAO-3.11.1.md`
- `docs/dynamic-automations/REVISAO-3.11.1.md`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/automation/Builder.jsx`
- `frontend/src/automation/Controls.jsx`
- `frontend/src/automation/engine.js`
- `frontend/src/automation/run.js`
- `frontend/src/automation/studio.css`
- `frontend/tests/publications.test.js`
