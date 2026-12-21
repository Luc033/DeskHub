# DeskHub 3.6.1 · Refinamentos para homologação

Candidata local em `codex/automacoes-3.6.0`. Frontend e backend em 3.6.1. Na consulta de versionamento, a última release encontrada foi v3.5.7 e não havia tag v3.6.1. Sem publicação, migração adicional, nova dependência ou troca do motor de automações nesta rodada.

## Uso e rastreabilidade

A numeração A corresponde aos critérios da seção 28 do anexo de Hub e construtor. B corresponde aos critérios finais do anexo de usabilidade. Os grupos indicam onde revisar cada requisito. A cobertura automatizada e seus limites estão abaixo.

### 1. Hub rápido · A1–8

Na criação rápida, preencha o comando sem gatilho ou deixe-o vazio. Experimente uma mensagem de título “Olá” e comando `bomdia`. Use `/bomdia` ou `|bomdia` no editor desejado. Os outros gatilhos incluem `:calendario`, `<vendas` e `&central-ajuda`. No próprio menu é possível buscar e inserir diretamente um emoji. A largura de referência é 420 px, limitada pelo espaço disponível.

A montagem dos pedidos rápidos em Attendances omitia command para mensagens, rotas e links. A inspeção com formulário sintético reproduziu a ausência nos três pedidos. Além disso, o autocomplete limitava a lista antes da classificação e o catálogo do Studio omitia o comando. A correção transmite o campo, atualiza o catálogo e prioriza correspondências exatas. O formulário reaproveita vínculos de variáveis, prévia e conversão para texto literal. O menu devolve a inserção ao editor de origem.

Em templateBindings, a comparação desconsidera caixa, acentos e espaços nas extremidades. A transação serializa a checagem e a escrita por usuário e catálogo. A edição com o mesmo comando normalizado continua permitida para duplicatas históricas. Não há deduplicação de registros antigos.

### 2. Busca integrada · B1–7

Em uma ação com origem Hub, digite no seletor único. Use setas e Enter ou clique, Esc para cancelar e o controle de limpeza para trocar a origem. Picker e searchHub fazem a busca local no catálogo autorizado. A lista mostra ícone e título. Confira a prévia se houver nomes iguais. Pesquise “rejeicao 528” e repita com um erro de digitação na palavra. 529 e 1528 devem ficar de fora. O fluxo guarda tipo e ID. Uma mudança no item afeta execuções futuras. Uma referência excluída requer revisão do bloco.

### 3. Fluxos · A9–16, B8–11 e B27

Recolha os painéis pelas respectivas bordas. No canvas selecione uma saída e depois o destino, inclusive a partir do início. Esc cancela. ENTÃO e SENÃO têm destinos independentes. O grupo de regras aceita Todas ou Qualquer. Os controles de bloco ficam junto à seleção, com o inspetor e a ação de salvar separados da área rolável.

graph.js segue as conexões para identificar vizinhos. A posição no array não define a execução. Subir e descer ficam restritos a trocas lineares seguras. Ao excluir uma condição com saídas distintas, escolha visualmente o caminho que continuará ou cancele. Confira os blocos sem ligação antes de ativar. Use Desfazer e Refazer para rever a operação. Valide e simule os dois caminhos antes de salvar.

### 4. Modal · complemento, A17–20 e B24–26

Tab percorre Nome do cliente → Descrição → CNPJ → Ticket → Tratativa Final → Anotações Internas e depois os controles auxiliares. Shift + Tab inverte a navegação. Botões de cópia acompanham os campos e cabeçalhos. Os atalhos ficam junto à descrição. Desfazer automação aparece junto a Automações quando disponível. A antiga linha de controles cede espaço aos editores.

Alt + D ou F2 inicia os dois segundos de captura. Solte Alt antes de usar o teclado numérico, com Shift ou Ctrl + Shift para os demais grupos. F2 atende navegadores que reservam Alt + D. Ver também [rascunhos e atalhos](RASCUNHOS-3.6.1.md).

### 5. Conta e infraestrutura · B12–20

FormFeedback concentra os alertas e controles de senha independentes. A limpeza global de armazenamento podia gerar aviso de outra aba. AuthContext consulta a sessão antes de atribuir uma troca. Os controles de senha voltam ao modo oculto ao limpar.

O painel administrativo filtrava uma amostra de 30 registros. Agora o backend aplica a janela de 30 dias e o filtro de falhas antes de contar e paginar. São dez por página em ordem decrescente de data e ID. Mudar o filtro volta à primeira página. Atualizar preserva a página válida. A consulta é independente da atualização de serviços.

O relatório operacional separa serviços, disco, uso do Docker, integridade da cópia e teste de restauração. Consulte os detalhes por foco, hover ou clique. Medição ausente não comprova indisponibilidade. Cópia íntegra não comprova restauração. Se o relatório estiver antigo, verifique a execução do coletor antes de concluir que houve falha.

### 6. Salvamento e regressão · B21–27

SaveStatus apresenta o estado da revisão junto a Finalizar. Uma confirmação atrasada da revisão A não pode marcar B como salva. Ao encontrar um conflito, confira os detalhes e preserve o texto antes de sair se a cópia local não puder ser confirmada. O indicador usa o ciclo existente de persistência e recuperação. Evite limpar o armazenamento enquanto houver alterações pendentes.

## Verificações executadas

- ESLint e build do frontend concluídos. Vite avisou sobre tamanho de bundle. 50 testes de frontend passaram, incluindo ordenação, códigos, grafo, conflitos de revisões, recuperação e perda de resposta.
- Prisma validado e 28 migrations existentes aplicadas em PostgreSQL temporário isolado. Dados sintéticos. Nenhuma operação no banco em uso.
- Nove testes de integração passaram em emoji-ui, operations, productivity, security e studio360. Após ajustes finais, nova rodada de quatro testes de diagnóstico, contrato e Studio passou em Chromium e Firefox. São reexecuções parciais.
- Dois testes em security.test.js passaram novamente com colisão simultânea de comandos, edição de duplicata legada, isolamento de contas e paginação. Duas criações concorrentes resultaram em um HTTP 201 e um HTTP 400 por duplicidade.
- Teste HTTPS isolado na porta 5173 passou com cookies seguros, login, CSRF, sessões, abas, controles de senha, clipboard e autosave. Integrações externas simuladas.
- Verificações automatizadas adicionais com API simulada em Windows (Chrome e Firefox) e Ubuntu 24.04 em contêiner (Chromium e Firefox). Navegação, criação rápida, inserção em ambos os editores e sequências numéricas com eventos sintéticos. Sem homologação manual de teclado físico, dispositivos da LAN ou cadastros reais.
- No host, a coleta de discos funcionou. O Docker retornou erro de snapshot ao medir o cache de build. O uso ficou indisponível. Quatro serviços ativos saudáveis na conferência. Verificar espaço antes de eventual implantação. Nenhuma limpeza realizada.

## Evidências sintéticas

[Hub](evidencias-3.6.1/361-hub.png) · [Busca](evidencias-3.6.1/361-busca.png) · [Reconexão](evidencias-3.6.1/361-reconexao.png) · [Segurança](evidencias-3.6.1/361-seguranca.png) · [Modal desktop](evidencias-3.6.1/361-desktop.png) · [Modal estreito](evidencias-3.6.1/361-mobile-final.png)

## Revisão de fechamento da 3.6.1

- Limpar seleção do Hub remove somente a referência. Recolher o inspetor mantém o cenário da simulação. O retorno ao Hub usa ArrowLeft do Lucide. Os separadores das automações usam hífen.
- Ao confirmar uma sugestão antes da próxima atualização visual, o editor confere novamente o comando se a digitação continuou no mesmo gatilho.
- Rascunho recuperado identifica a retomada antes da sincronização. Tentar novamente reenvia sem finalizar. Resolver conflito abre a recuperação para comparar versões. Manter rascunho e sair adia a decisão para o sino. As duas ações conferem a cópia local antes de fechar.
- Testes de Studio em PostgreSQL isolado cobriram limpeza, simulação, recuperação, reenvio após HTTP 503 e conflito com outro dispositivo. O teste espera a animação de abertura terminar antes de clicar no X.
- O build final passou pelo ESLint, por 50 testes de frontend e pelos testes automatizados de Tab, Hub e atalhos no Chrome e Firefox do Windows e no Chromium e Firefox do Ubuntu.

## Indicadores de carregamento

O componente compartilhado em `frontend/src/shared/components/LoadingIndicator.jsx` concentra os indicadores SVG e os esqueletos de conteúdo. Use `LoadingIndicator` com `size` xs, sm, md ou lg e `tone` teal, mint, amber, neutral ou inherit. Informe a operação em `label`. Use label vazio quando um texto acessível adjacente já explica a operação. O CSS adia somente a entrada visual e desativa o movimento com prefers-reduced-motion.

| Área auditada | Apresentação durante a consulta |
| --- | --- |
| Sessão, login, CEP e dados cadastrais | Arcos em tela, botões e inputs |
| Hub, QuickLinks, avisos, anotações e emojis | Cartões ou linhas no primeiro acesso, feedback de atualização, erro e nova tentativa |
| Atendimentos, Deep Search e KPI | Espaço reservado para indicadores, cartões e painéis. Valores consultados aparecem após resposta |
| Configurações, segurança, automações e atalhos | Painéis, tabelas, seletores, simulação e feedback ao salvar |
| NF-e e rascunhos | Indicador compartilhado junto ao progresso ou ao estado de gravação |

A busca local síncrona permanece imediata. Para testar consultas remotas, após gerar o build use `node --test tests/loading-ui.test.js` na pasta backend com os navegadores configurados como nos testes de Studio. As respostas simuladas são liberadas pelo teste após verificar a interface. A suíte cobre falhas, nova tentativa, ausência de resultados e largura do painel. Não requer o banco real.

Capturas com dados sintéticos em [Atendimentos](evidencias-3.6.1/loading-att.png), [Deep Search](evidencias-3.6.1/loading-deep.png), [KPI](evidencias-3.6.1/loading-kpi.png) e [tela estreita](evidencias-3.6.1/loading-mobile.png).
