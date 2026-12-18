# DeskHub 3.5.1

Versão `v3.5.1`, homologada localmente a partir da `v3.5.0`.

## O que mudou

- **Indicadores históricos**. Abra Configurações → KPI → Ajuste de indicadores históricos. Escolha um dia ou até 366 dias corridos, incluindo os extremos. Informe perdidas, pausas ou ambos. A opção de pular fins de semana não exclui feriados. Confira os totais antes de confirmar.
- **Deep Search**. O topo de cada resultado mostra o número diário, o ID interno e a lixeira. O trecho encontrado fica destacado. As datas e a ação de abrir ficam no rodapé.
- **Seleção de atendimentos**. A lista diária e a pesquisa permitem marcar até 200 registros por exclusão. Confira datas, tipos e estados antes de digitar `EXCLUIR`. Uma alteração concorrente cancela o lote inteiro. A exclusão individual continua disponível fora do modo de seleção.
- **Abertura de atendimentos**. As partículas continuam enquanto o ponteiro permanece sobre Novo. A janela cresce de 65% a 100% em 620 ms ao criar um atendimento ou abrir um card em andamento ou finalizado. A recuperação de rascunhos mantém a entrada anterior. A preferência por movimento reduzido continua disponível.
- **Atalhos**. As configurações mostram três grupos com ocupação e interruptores. A ajuda fica aberta até ser fechada. O seletor mantém 30 posições, inclusive as indisponíveis, com navegação por setas e indicações de tecla.

## Antes de usar

Em **Preencher dias sem registro**, qualquer linha existente é preservada, inclusive quando contém zeros. Em **Substituir valores existentes**, apenas os campos escolhidos mudam. Não há soma com o valor anterior. Campos omitidos em dias novos usam o padrão zero do banco. Dias sem mudança contam como preservados. Os totais da prévia somam os valores finais das linhas a gravar, sem incluir dias ignorados ou preservados.

Atualize as abas antigas antes de lançar dados. Para excluir, resolva rascunhos e encerre edições nos outros dispositivos. A seleção é limpa ao trocar o contexto da listagem. Carregar outra página mantém apenas o que você já marcou. Se a resposta se perder, confira a lista consultada novamente.

**Não há nova migration nem dependência adicional.** O PostgreSQL conserva os mesmos 24 registros de migração da base atualizada. Siga o [guia local em PowerShell](docs/ATUALIZAR-3.5.1.md) para backup, atualização em série e retorno à versão anterior.

## Homologação

Consulte a [matriz de requisitos, testes, arquivos e limitações](docs/HOMOLOGACAO-3.5.1.md). As capturas abaixo usam contas e atendimentos sintéticos.

| Interface | Claro | Escuro |
|---|---|---|
| Ajuste histórico | [Abrir](docs/qa-3.5.1/historico-claro.png) | [Abrir](docs/qa-3.5.1/historico-escuro.png) |
| Prévia dos KPIs | [Abrir](docs/qa-3.5.1/previa-claro.png) | [Abrir](docs/qa-3.5.1/previa-escuro.png) |
| Resultados da Deep Search | [Abrir](docs/qa-3.5.1/resultados-claro.png) | [Abrir](docs/qa-3.5.1/resultados-escuro.png) |
| Seleção e checkboxes | [Abrir](docs/qa-3.5.1/selecao-claro.png) | [Abrir](docs/qa-3.5.1/selecao-escuro.png) |
| Resumo para exclusão | [Abrir](docs/qa-3.5.1/excluir-claro.png) | [Abrir](docs/qa-3.5.1/excluir-escuro.png) |
| Botão Novo | [Abrir](docs/qa-3.5.1/novo-claro.png) | [Abrir](docs/qa-3.5.1/novo-escuro.png) |
| Versão inicial da animação aos 60 ms | [Abrir](docs/qa-3.5.1/abertura-60-claro.png) | [Abrir](docs/qa-3.5.1/abertura-60-escuro.png) |
| Versão inicial da animação aos 140 ms | [Abrir](docs/qa-3.5.1/abertura-140-claro.png) | [Abrir](docs/qa-3.5.1/abertura-140-escuro.png) |
| Versão inicial da animação aos 320 ms | [Abrir](docs/qa-3.5.1/abertura-320-claro.png) | [Abrir](docs/qa-3.5.1/abertura-320-escuro.png) |
| Ativo e inativo | [Abrir](docs/qa-3.5.1/alternancia-claro.png) | [Abrir](docs/qa-3.5.1/alternancia-escuro.png) |
| Grupos vazios | [Abrir](docs/qa-3.5.1/grupos-vazios-claro.png) | [Abrir](docs/qa-3.5.1/grupos-vazios-escuro.png) |
| Três grupos de atalhos | [Abrir](docs/qa-3.5.1/configuracoes-claro.png) | [Abrir](docs/qa-3.5.1/configuracoes-escuro.png) |
| Cadastro de atalho | [Abrir](docs/qa-3.5.1/cadastro-claro.png) | [Abrir](docs/qa-3.5.1/cadastro-escuro.png) |
| Ajuda de teclado | [Abrir](docs/qa-3.5.1/ajuda-claro.png) | [Abrir](docs/qa-3.5.1/ajuda-escuro.png) |
| Seletor e rodapé Lucide | [Abrir](docs/qa-3.5.1/seletor-claro.png) | [Abrir](docs/qa-3.5.1/seletor-escuro.png) |
| Seletor em tela pequena | [Abrir](docs/qa-3.5.1/seletor-movel-claro.png) | [Abrir](docs/qa-3.5.1/seletor-movel-escuro.png) |
| Regressão de hiperlinks | [Abrir](docs/qa-3.5.1/hiperlink-claro.png) | [Abrir](docs/qa-3.5.1/hiperlink-escuro.png) |

A sequência em câmera lenta combina quatro capturas reais do hover e da abertura em [tema claro](docs/qa-3.5.1/novo-claro.gif) e [tema escuro](docs/qa-3.5.1/novo-escuro.gif). Os intervalos do GIF foram alongados para inspeção. A animação atual leva 620 ms. Os quadros estáticos da tabela registram a versão inicial de 320 ms.
