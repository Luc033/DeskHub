# Revisão do motor de automações para o DeskHub 3.11.1

A correção permite que um bloco substitua o valor publicado por outro. O resultado da etapa anterior continua disponível por referência explícita. Duas saídas do mesmo bloco continuam impedidas de publicar no mesmo destino.

A branch `fix/3.11.1-automacoes` parte de `v3.10.0` (`8fbd044a958d4c9d3e9a579aae6ea60bba5d9065`). A implementação foi isolada na worktree `.worktrees/3111`. O commit de entrega pode ser identificado com `git log -1 --format=%H -- docs/dynamic-automations/REVISAO-3.11.1.md` nesta branch.

## Reprodução e causa

O teste recria os seis blocos com dados sintéticos, usando o exemplo de NF-e do projeto. O atalho insere a tratativa, seleciona XXX na descrição e aguarda a confirmação. Para o código 539, a extração publica no vínculo do código e a transformação monta `rejeicao-539`. Uma consulta exata retorna o conteúdo e o título da mesma mensagem. O título tem como destino o vínculo já preenchido na extração.

Na tag original, os dois testes com a configuração legada e ordens opostas das saídas falham com “Escolha um vínculo disponível, sem escrita duplicada.” O teste usa IDs válidos e iguais para a extração e o título. As capturas não permitem conferir o ID interno da automação original. Nenhum registro real foi alterado.

1. O validador usava o conjunto de vínculos do fluxo inteiro para detectar duplicidade. O segundo bloco era rejeitado antes da execução.
2. O executor acrescentava entradas, enquanto a leitura selecionava a primeira. A simples liberação do validador deixaria o valor antigo visível e os metadados com IDs repetidos seriam recusados pelo servidor.
3. A validação de entradas confundia leitura de uma publicação anterior com ciclo. O Hub bloqueava marcadores de vínculos e o servidor proibia referências entre publicações mesmo sem ciclo.
4. Uma consulta podia considerar ausente uma mensagem composta apenas por uma referência ainda pendente. O executor preserva o modelo até a atribuição, inclusive quando a dependência é indireta.

## Resultado esperado no caso fiscal

O exemplo usa a mensagem “Ver {{codigo_rejeicao}}” com o título “Duplicidade”. A tratativa começa com os marcadores de código e resolução ainda sem valor.

| Leitura depois da consulta | Atualização ligada ou opção ausente | Atualização desligada |
|---|---|---|
| Resultado da extração | 539 | 539 |
| Comando consultado | rejeicao-539 | rejeicao-539 |
| Variável de código corrente | Duplicidade | Duplicidade |
| Saída original do conteúdo da consulta | Ver 539 | Ver 539 |
| Tratativa resolvida | Código Duplicidade → Ver Duplicidade | Código 539 → Ver 539 |

Uma nova ocorrência inserida depois da consulta pode congelar o título mesmo que a ocorrência anterior conserve 539. Uma atribuição aceita com texto vazio conta como preenchimento. Uma etapa ignorada não publica. O encerramento do atendimento mantém a cópia final existente.

## Componentes e decisões

- **Editor.** Em `frontend/src/automation/`, `Controls.jsx` usa o componente `Switch` com o rótulo “Atualizar variáveis automaticamente”. `studio.css` alinha o controle. `Builder.jsx` preserva a ausência da propriedade ao voltar ao padrão em fluxos legados, evitando indicar alterações ou invalidar confirmações sem necessidade.
- **Definição.** `backend/src/routers/studio.js` valida o booleano opcional `autoUpdateVariables`. Somente `false` desativa a atualização. A escolha acompanha a definição do fluxo e seu controle de revisão. Nenhuma migração de produção é necessária.
- **Validação.** `frontend/src/automation/engine.js` e `backend/src/lib/engine.mjs` são equivalentes. Cada bloco valida seus destinos. O limite de 50 vínculos continua global. Uma entrada pode consumir um vínculo publicado em todos os caminhos que chegam ao bloco, inclusive por produtores distintos. Resultados explícitos continuam exigindo que o bloco de origem esteja acessível.
- **Execução e simulação.** `frontend/src/automation/run.js` calcula as saídas com os valores de entrada, valida o conjunto e substitui texto e marcadores por ID. As saídas originais continuam separadas. Simulador e execução real compartilham esse código. Com a atualização desligada, o texto resolvido fica literal. Marcadores pendentes recebem o identificador opcional `freezeFlow` para que uma confirmação posterior congele apenas as ocorrências da automação responsável.
- **Persistência.** `backend/src/lib/attendanceMeta.js` e `backend/src/controllers/AttendanceController.js` verificam referências diretas e consultam as definições do usuário quando há dependências em publicações. A verificação percorre composição e transformação, rejeita ciclos e mantém limites de profundidade, tamanhos e unicidade de IDs. O instantâneo de atendimentos encerrados permanece independente.
- **Testes.** `frontend/tests/publications.test.js` cobre o fluxo fiscal, simulação, caminhos alternativos, histórico, ausência, congelamento e ciclos. `backend/tests/dynamic370.test.js` exercita os navegadores, a leitura da configuração, o teclado e a cópia da tratativa. `backend/tests/studio360.test.js` espera a abertura do menu de atalhos antes do clique.

## Verificações

| Verificação | Resultado |
|---|---|
| Reprodução com os arquivos de `git archive v3.10.0` | Dois casos reproduziram o erro original com a ordem normal e invertida. |
| Frontend com `npm test` | 89 aprovados. |
| Frontend com `npm run typecheck`, `npm run lint` e `npm run build` | Concluídos com código zero. |
| Backend com `node --test --test-concurrency=3 tests/*.test.js` | Rodada inicial com 44 aprovações, 17 falhas e 5 casos condicionais ignorados. |
| Reexecução de 13 arquivos com o banco migrado e concorrência 2 | 24 de 25 aprovados. Studio no Chromium excedeu o tempo ao recuperar rascunhos e passou na repetição individual. |
| Indicadores e histórico com `node --test tests/kpi.test.js` | Aprovado em repetição isolada. As 17 falhas iniciais tiveram reexecução bem-sucedida. |
| Pacotes e console com `RESOURCES_QA=1` e `CONSOLE_QA=1` em banco separado | 21 aprovados, incluindo quatro casos condicionais da suíte principal e a reconstrução do fluxo com duas saídas. |

Os números das rodadas se sobrepõem. A primeira instalação local com `prisma db push` não incluiu as funções de busca, restrições e registros iniciais das migrações. As repetições usaram PostgreSQL 16 descartável com `prisma migrate deploy`. Os testes de interface utilizaram Chrome e Firefox em modo headless. O teste HTTPS dedicado depende do ambiente com certificado de teste e NSS e ficou fora desta validação no Windows.

## Riscos e integração futura

- Repetir os testes de navegador em série na integração contínua. A execução concorrente apresentou esperas excedidas. As verificações automatizadas não substituem a conferência visual de todos os tamanhos de tela.
- Uma gravação com marcadores dentro das publicações faz uma consulta adicional à configuração do Studio para identificar dependências indiretas. Revalidar o tempo de gravação em fluxos grandes.
- Após a publicação da 3.11.0 e autorização do administrador, criar uma branch de integração a partir da versão publicada. Comparar as alterações no controlador de atendimentos e nas configurações de automação. Aplicar o commit da correção e manter as duas cópias do motor idênticas.
- Repetir o teste de contrato, a matriz fiscal, a recuperação de rascunhos, a finalização, a importação de pacotes e os testes de interface. A entrega desta branch não inclui merge, mudança de versão, tag ou publicação.
