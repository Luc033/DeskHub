# DESKHUB 3.3.3 — EDITORES INTELIGENTES E INTELIGÊNCIA CADASTRAL

## 1\. Missão e escopo

Implemente integralmente esta especificação no repositório https://github.com/Luc033/DeskHub. A entrega deve contemplar os dois módulos abaixo, na mesma versão 3.3.3:

* Módulo A: comandos de edição Markdown, atalhos, barra de formatação, hiperlinks, listas inteligentes e seletor dos 20 ícones sólidos.
* Módulo B: cópia de CNPJ formatado, identidade cadastral, modal de informações, integração BrasilAPI pelo backend, snapshots históricos, cache persistente, controle de tráfego e tratamento de falhas.

A base analisada é v3.3.2, commit `8863a2eb1aaed68b600e31f95a60d8d2ffacd85f`. Confirme o HEAD, tags, branches, alterações locais e migrations antes de iniciar. Preserve o trabalho existente, inclusive eventual implementação já iniciada desta atualização. Não reinicie desnecessariamente nem sobrescreva trabalho de terceiros.

Trata-se de uma implementação, não apenas de uma proposta. Trabalhe em ambiente isolado, em etapas rastreáveis, com código, testes, documentação e evidências. Não encerre após construir uma interface visual sem conectar seus comportamentos. Prepare a release e apresente os resultados para homologação do responsável antes da publicação definitiva.

## 2\. Restrições fundamentais

* Preservar React, Vite, Tailwind CSS, Lucide React, CodeMirror 6, Node.js, Express, Prisma 5.22, PostgreSQL 16 e Docker Compose. Confirmar as versões efetivamente instaladas. Evitar novas dependências e serviços de infraestrutura sem justificativa.
* Não substituir CodeMirror por Tiptap, contentEditable próprio ou editor HTML para os atendimentos.
* O Markdown bruto permanece a única fonte de verdade das tratativas e anotações. Não converter o conteúdo armazenado em HTML, nem trocar comandos de imagem por SVG ou caracteres Unicode no documento.
* Preservar KPIs, histórico, Deep Search, isolamento por usuário, máscaras de CNPJ, menus, autocomplete, extensão, rascunhos, autosave, finalização, clipboard, confirmações e modos de visualização já existentes.
* Não modificar migrations publicadas, seus checksums, nem o histórico de `\_prisma\_migrations`. Não usar `migrate reset`, `db push --force-reset`, `docker compose down -v` ou qualquer limpeza indiscriminada de volumes.
* Não acessar o banco de dados real, dados de clientes, credenciais ou atendimentos de produção. Usar fixtures sintéticas e bancos isolados.
* Não enviar conteúdo de atendimentos, anotações, dados de usuários ou identificadores além do CNPJ necessário à BrasilAPI. Não utilizar IA externa para interpretação cadastral.
* Não implementar sublinhado, tachado, cores, fontes arbitrárias, citações ou sintaxes adicionais sem evidência de compatibilidade com o sistema externo.

## 3\. Auditoria e arquitetura inicial

Revisar os arquivos efetivamente presentes na base:

* `frontend/src/Attendances.jsx`, `frontend/src/CnpjInput.jsx`, `frontend/src/lib/cnpj.js`.
* `frontend/src/features/attendances/editor/AttendanceEditor.jsx`, `EditorToolbar.jsx`, `editorCommands.js`, `formattingParser.js`, `formattingDecorations.js`, `LinkEditorPopover.jsx`.
* `frontend/src/features/attendances/editor/images/iconRegistry.js`, `InlineImageWidget.js`, `SolidIcon.jsx`.
* `frontend/src/lib/attendanceSession.js`, `attendanceDraftStorage.js`, `attendanceClipboard.js`, `api.js` e o hook de autocomplete utilizado.
* `frontend/src/shared/components/PanelDialog.jsx`, `frontend/src/index.css` e tokens visuais existentes.
* `backend/prisma/schema.prisma`, `backend/src/controllers/AttendanceController.js`, `AttendanceSearchController.js`, `backend/src/routers/routes.js`, middleware de autenticação e configuração do backend.
* Testes atuais, relatórios `RELEASE-3.2.1.md`, `RELEASE-3.3.0.md`, `RELEASE-3.3.2.md` e guia `docs/ATUALIZAR-3.3.1.md`.

Reproduzir e documentar a ausência de comandos de formatação: na base 3.3.2, o editor registra keymaps de histórico e padrão, mas não os comandos Markdown planejados; a barra contém visualização, desfazer, refazer e limpar. Confirmar também a consulta CNPJ direta pelo navegador, debounce de 800 ms e aproveitamento apenas de `razao\_social`.

Separar comandos do editor, apresentação, integração cadastral, armazenamento e governança de requisições. Evitar concentrar toda a lógica em Attendances.jsx. Aproveitar componentes e serviços existentes.

## 4\. Módulo A — Barra de ferramentas dos dois editores

### 4.1. Aparência

Adicionar a mesma barra funcional à Tratativa Final e às Anotações Internas. Preservar os controles existentes, o botão da extensão quando aplicável, as cores próprias de cada editor e as proporções do modal.

Ordem visual proposta: Título H3, Negrito, Itálico, Hiperlink, Código, Lista não ordenada, Lista ordenada, Inserir ícone; separador; alternar prévia/Markdown, Desfazer, Refazer e Limpar. Não eliminar nenhum controle anterior.

Usar ícones Lucide adequados: Heading3, Bold, Italic, Link, Code, List, ListOrdered, Image, Eye/CodeXml, Undo, Redo e Eraser (confirmar nomes na biblioteca instalada). As ferramentas podem utilizar o estilo normal do design system; os 20 ícones inseridos no conteúdo devem manter o estilo sólido da 3.3.2.

Agrupar os botões, com espaçamento consistente, tooltip, foco visível, microinterações discretas, estado ativo e desabilitado. Em telas menores, permitir quebra controlada em duas linhas ou agrupamento acessível, sem esconder os controles principais, sem rolagem horizontal e sem reduzir excessivamente a altura do editor. Validar claro/escuro e `prefers-reduced-motion`.

### 4.2. Comandos e atalhos

|Ferramenta|Atalho Windows/Linux|Sintaxe|
|-|-|-|
|Negrito|Ctrl+B|`\*\*texto\*\*`|
|Itálico|Ctrl+I|`\*texto\*`|
|Título H3|Ctrl+Shift+3|`### texto`|
|Hiperlink|Ctrl+K|`\[texto](URL)`|
|Lista não ordenada|Ctrl+Shift+8|`- texto`|
|Lista ordenada|Ctrl+Shift+7|`1. texto`|
|Código inline|Botão|``texto``|
|Inserir ícone|Botão|`!\[nome](URL)` ou sintaxe catalogada|
|Desfazer|Ctrl+Z|Histórico existente|
|Refazer|Ctrl+Y e Ctrl+Shift+Z, conforme plataforma|Histórico existente|

Utilizar `Mod` quando adequado para macOS, sem prejudicar Windows, Linux ou ABNT2. Validar as teclas numéricas com Shift em layouts reais e tratar AltGr/IME corretamente. Não interceptar combinações fora do editor ativo, em campos CNPJ/ticket/descrição, na busca histórica ou dentro de outros diálogos. Evitar conflito com navegador, autocomplete, teclas de composição, Enter, Escape e Tab. Impedir o comportamento padrão do navegador somente quando o comando do editor for efetivamente consumido.

Botões e atalhos devem chamar os mesmos comandos CodeMirror, não implementar duas lógicas divergentes. Usar uma única transação isolada de histórico por ação, com seleção e mapeamento de offsets UTF-16 corretos. Não recriar EditorView para aplicar formatação.

### 4.3. Seleção, cursor e alternância de estilo

Regras obrigatórias para negrito, itálico e código:

* Com texto selecionado, envolver a seleção com os delimitadores correspondentes, preservando o texto selecionado e sua direção quando viável. Exemplo: `Acesse Natureza de operação no sistema.` com apenas `Natureza de operação` selecionado deve tornar-se `Acesse \*\*Natureza de operação\*\* no sistema.`.
* Sem seleção e fora de um estilo, inserir os delimitadores e posicionar o cursor entre eles: `\*\*|\*\*`, `\*|\*` ou o par de crases. O símbolo `|` é ilustrativo; jamais será gravado. A próxima digitação deve acontecer dentro dos delimitadores.
* Ao acionar novamente o mesmo comando em um trecho integralmente estilizado selecionado, retirar somente os delimitadores daquele estilo, sem apagar texto nem estilos aninhados. Não produzir duplicações involuntárias.
* Com cursor imediatamente antes do delimitador de fechamento, acionar novamente o estilo deve mover o cursor para depois do fechamento, permitindo continuar com texto normal; o trecho anterior deve permanecer formatado.
* Se os delimitadores ainda estiverem vazios, a segunda ativação pode removê-los e restaurar o cursor. No meio de texto já estilizado, permitir encerrar o estilo na posição do cursor quando isso puder ser feito sem corromper os trechos adjacentes; preservar o estilo dos caracteres anteriores e posteriores. Se a edição parcial for ambígua, informar o usuário e não corromper a sintaxe.
* Em uma seleção parcial dentro de estilo existente, delimitar corretamente os segmentos que continuam formatados e remover o estilo somente da seleção, desde que os intervalos sejam sintaticamente seguros. Não cortar destinos de links, marcadores de imagem, códigos protegidos ou pares de delimitadores.
* Para seleção mista, aplicar o estilo aos trechos que ainda não o possuem, evitando aninhamento redundante; a próxima ação deve permitir remover a formatação aplicada. Documentar os critérios de seleção mista e testar.
* Preservar espaços iniciais/finais, acentos, emoji, CNPJ, números, quebras de linha e demais caracteres. Não introduzir espaços como solução invisível para problemas de parser.
* Seleções que atravessam parágrafos separados por linhas vazias devem respeitar os limites já definidos no parser. Aplicar intervalos válidos por bloco, sem remover linhas vazias. Preservar o negrito multilinha de listas consecutivas já suportado.

Os delimitadores devem ficar acessíveis quando o cursor/seleção estiver dentro do trecho, conforme o comportamento atual da prévia. O modo bruto mostra o comando literalmente. Ambos permitem executar todas as ferramentas.

### 4.4. Combinações de formatação

Permitir negrito com itálico, hiperlinks com negrito/itálico e ênfase envolvendo ícones, preservando a semântica da versão 3.3.2. O parser atual considera a abertura `\*\*\*` ambígua; não gerar sintaxe que o próprio DeskHub não reconheça.

Investigar e implementar reconhecimento coerente para combinações explícitas, inclusive o candidato Markdown `\*\*\*texto\*\*\*`, com testes de abertura, fechamento, remoção de apenas um estilo e regressão dos delimitadores incompletos. Não confundir asteriscos de URLs, código, listas ou imagens com ênfase. Manter comportamento literal para sequências realmente incompletas/ambíguas.

Antes de declarar a combinação integralmente compatível, validar a sintaxe correspondente no sistema externo. Se esse acesso não estiver disponível, documentar a limitação e fornecer exemplos mínimos para homologação pelo responsável. Não alegar compatibilidade externa não verificada nem publicar sem esclarecer essa pendência. Preservar as combinações já validadas na 3.3.2.

### 4.5. Título H3

O comando de título atua na linha completa onde está o cursor, mesmo sem seleção. Com várias linhas selecionadas, aplicar a cada linha textual selecionada, sem transformar linhas vazias ou a linha seguinte apenas porque a seleção termina no seu início.

Inserir ou remover exatamente o prefixo `### `. Não duplicar hashtags. Manter o conteúdo, a seleção e a indentação pertinente. Tratar conflito com marcadores de lista de maneira previsível e sem apagar texto; converter explicitamente quando o usuário escolhe outro estilo de linha. Não transformar conteúdo de código protegido em título.

Preservar a estilização validada na 3.3.2: fonte de 14 px como o texto normal, peso aproximado 700, recuo de 4 px a menos e 6 px de espaçamento vertical acima e abaixo, por decoração de linha. Não acrescentar quebras de linha ao Markdown para simular espaçamento.

### 4.6. Hiperlinks

Ao clicar no botão ou Ctrl+K, abrir um popover acessível com texto de exibição e URL. Preencher o texto selecionado; com cursor em link existente, abrir sua edição. Sem seleção, permitir informar ambos os campos.

Reutilizar/adaptar `LinkEditorPopover.jsx`, validando protocolos HTTP/HTTPS e a sintaxe do link, inclusive parênteses balanceados. Disponibilizar salvar, cancelar, testar URL de forma explícita e remover link existente preservando o texto e a ênfase externa. Não abrir sites automaticamente, não aninhar links inválidos e não permitir javascript:, data:, file: ou esquemas inseguros.

Capturar a instância, seleção e revisão do documento no momento da abertura; se houver edição concorrente incompatível, não aplicar mudanças em offsets obsoletos. Ao fechar, devolver o foco ao editor correspondente. Inserção, alteração e remoção devem constituir operações individuais reversíveis.

### 4.7. Listas inteligentes

Os comandos atuam sobre as linhas abrangidas pela seleção ou a linha atual. Lista não ordenada utiliza `- ` como marcador padrão, preservando o reconhecimento de `\* ` e `•` já utilizado em conteúdo importado. Lista ordenada utiliza `1. `, `2. `, etc.

* Aplicar marcador somente às linhas relevantes, sem apagar o conteúdo, sem duplicar marcadores e sem reformatar parágrafos não selecionados.
* Se todas as linhas selecionadas já forem do tipo escolhido, remover seus marcadores; se forem de tipos diferentes, converter para o tipo solicitado. Em listas ordenadas, numerar de forma coerente com a sequência local; não renumerar o restante do documento indiscriminadamente.
* Enter ao final de item não vazio: continuar com o marcador equivalente ou próximo número. Enter em item vazio: remover o marcador e encerrar a lista. Shift+Enter não deve criar novo item automaticamente. Enter no meio do texto deve preservar a parte restante e a seleção.
* Respeitar precedência do autocomplete quando sua lista de sugestões estiver aberta. Não introduzir marcadores em blocos de código ou alterar texto colado automaticamente.
* Preservar o comportamento visual e o suporte a ênfase multilinha da 3.3.2. Documentar eventuais particularidades das listas do sistema externo, inclusive formatação visual própria dos itens ordenados.

### 4.8. Seletor de ícones sólidos

Ao clicar em Inserir ícone, abrir um popover compacto com busca por nome, descrição e aliases em português. Mostrar os 20 registros existentes do `iconRegistry.js` usando o mesmo `SolidIcon.jsx` da prévia. Não criar um catálogo divergente nem exigir digitação manual de URLs.

Manter as 20 entradas: preferências (dois caminhos), central, carrinho multi, duas lixeiras, três pontos horizontal e vertical, calendário, central de ajuda, filtro, impressão, notificações, OBS, AVISO, ATENÇÃO, DICA, link externo, central de extensões e sair. Reutilizar as URLs literais e nomes do registro publicado, inclusive `images/cog.png` e `images/sign-out.png`. O caso legado de saída deve usar a sintaxe que o parser atual reconhece ou outra sintaxe de imagem já suportada; validar a prévia e preservar o caractere adicional dos registros históricos.

* Ícones preenchidos (filled/solid), não apenas outlines, com detalhes internos legíveis e sem fundo quadrado/circular artificial.
* Manter 16 × 16 px e margens atuais na prévia; no seletor podem ser maiores para identificação. Tema claro e escuro, tooltips e nomes acessíveis.
* Sem download de PNG, sem carregar URLs arbitrárias, sem proxy de imagens. Para sintaxe desconhecida, manter fallback genérico sólido da 3.3.2.
* Inserir a sintaxe original correspondente à posição do cursor. Se houver seleção, não substituir texto existente acidentalmente: inserir após a seleção e manter o texto intacto. Preservar formatação envolvente válida.
* Seleção por teclado, Enter, Escape, foco, busca sem acento, tratamento de ausência de resultados. O popover deve lembrar o editor e a posição corretos e impedir inserção em documento que mudou de maneira incompatível enquanto estava aberto.
* Verificar as cores semânticas com a referência anterior quando disponível; não inventar correspondências exatas. Manter o catálogo existente caso a imagem original não esteja disponível.

### 4.9. Estado ativo e modos de visualização

Os botões devem refletir o estado do cursor/seleção usando os tokens reais do parser e as regras de linha. Distinguir estado ativo, inativo e seleção mista quando possível; aplicar `aria-pressed` adequado. A seleção não pode ser perdida ao clicar na barra. Os tooltips mostram nome e atalho.

Manter Tratativa Final em prévia e Anotações Internas em Markdown bruto por padrão, com alternância independente. Não modificar a instância EditorView nem o histórico ao alternar. O comando de visualização não é uma edição. Não disparar autosave apenas por mudança de modo, foco ou decoração.

A cópia padrão e os botões de finalizar/copiar devem continuar enviando o Markdown bruto, não o DOM decorado. Inserir, formatar ou remover estilo deve disparar o fluxo normal de autosave, uma vez por edição efetiva. Nenhuma operação em um editor pode alterar conteúdo, estado de estilo ou histórico do outro.

## 5\. Módulo B — Input CNPJ e identidade cadastral

### 5.1. Botão de copiar CNPJ: posição definitiva

O botão Copy do Lucide fica **DENTRO da área visual do input CNPJ, imediatamente ANTES do ícone atual de validação**. Ordem da esquerda para a direita: valor editável, botão de copiar, indicador CheckCircle2 (válido) ou AlertTriangle (inválido). Não colocar o botão fora do campo nem substituir o indicador de validade.

Implementar como botão irmão do input no mesmo wrapper, com posicionamento/padding seguros; não aninhar elementos dentro do elemento HTML input. Reservar espaço à direita para ambos os controles. O indicador de validação continua não interativo. Não sobrepor caracteres, cortar o CNPJ, quebrar a máscara, a seleção ou o foco. Em telas pequenas, reorganizar a grade do formulário, não esconder os controles.

Copiar exatamente a representação formatada do valor preenchido, inclusive CNPJ inválido ou incompleto para conferência. Preservar letras, números, pontos, barra, hífen e zeros à esquerda. Utilizar o `maskCNPJ` existente quando necessário, nunca converter em número. Desabilitar somente quando vazio. Não corrigir o CNPJ nem fazer consulta de rede ao copiar. Usar `type=button`, tooltip e aria-label `Copiar CNPJ formatado`, microinteração e feedback de hover/foco.

Reutilizar `writeText`/`copyToClipboard` e toast existente. Sucesso: `CNPJ copiado com sucesso!`. Falha: mensagem clara, sem falso sucesso. Permitir copiar CNPJ também na leitura de atendimentos finalizados quando disponível, sem editar seu conteúdo.

### 5.2. Cabeçalho e botão de informações

Hoje a razão social é truncada no cabeçalho. Reformular somente o necessário: grupo de identidade com `min-w-0` e texto flexível truncado por ellipsis, tooltip da razão social completa e ícones/botões com largura reservada (`shrink-0`). O novo botão deve ficar imediatamente após o texto da razão social, inclusive truncado, e antes do controle de fechamento do modal. Preservar o badge de tipo/status, categoria e demais controles existentes.

No sucesso, mostrar razão social e um botão `Info` sólido, círculo preenchido e letra i legível, sem estilo vazado. Reaproveitar `SolidIcon` ou solução SVG equivalente e segura. Tooltip: `Consultar informações cadastrais`. O botão abre o modal com os dados armazenados; não dispara nova consulta à BrasilAPI.

No erro ou ausência de resultado, substituir o botão Info por RefreshCw para nova tentativa. A razão social deve apresentar aviso com mesma família, tamanho e hierarquia tipográfica do cabeçalho, mas cor semântica e/ou itálico discreto que o diferencie de um nome empresarial verdadeiro. O botão de nova tentativa nunca burla cooldown, cache negativo ou limite interno. Mostrar spinner durante a consulta; bloquear cliques duplicados.

Se a razão social for muito longa, somente o texto trunca. Info/Refresh, categoria e Fechar/X não podem desaparecer, sobrepor-se ou criar overflow. Em largura reduzida, permitir quebra planejada de grupos mantendo o botão imediatamente junto à identidade. Testar nomes longos, nome sem espaços, Unicode e layout em 1920, 1366, 768 e 390 px.

### 5.3. Estados do cabeçalho e toasts

|Estado|Identidade exibida|Controle|
|-|-|-|
|CNPJ vazio|Razão social indisponível|Nenhum|
|CNPJ inválido|CNPJ inválido|Nenhum|
|Consulta em andamento|Consultando dados cadastrais...|Spinner|
|Sucesso|Razão social retornada|Info sólido|
|Sucesso parcial com dados úteis e sem nome|Razão social não informada|Info sólido, com indicação de dados parciais|
|Não encontrado|Dados cadastrais não encontrados|RefreshCw|
|Falha de conexão/provedor|Consulta temporariamente indisponível|RefreshCw|
|Limite, cooldown ou bloqueio|Consulta temporariamente pausada|RefreshCw desabilitado até retryAt, com explicação|
|Snapshot existente|Razão social registrada|Info sólido|
|Legado sem snapshot, com CNPJ válido|Razão social registrada, quando houver|Consultar, somente sob demanda|

Não persistir avisos, erros, mensagens de loading ou textos de placeholder em `companyName`; isso poluiria a Deep Search. Manter o nome legítimo quando uma consulta complementar falhar, indicando o problema separadamente. Ao trocar efetivamente o CNPJ normalizado, limpar a associação e o nome anteriores antes de iniciar outra consulta. Mudança apenas de máscara/maiúsculas não deve gerar nova consulta nem perder o vínculo.

Reutilizar o toast existente, com estilos de sucesso, aviso e erro coerentes com o sistema. Exemplos: `Nenhuma informação cadastral foi encontrada para este CNPJ.`, `Não foi possível consultar a BrasilAPI. Tente novamente mais tarde.`, `Consultas externas temporariamente pausadas. Tente novamente após \[horário].`. Não emitir erros ao digitar CNPJ incompleto ou inválido, nem repetir toasts por rerender, cancelamento ou resposta obsoleta. A consulta cadastral é auxiliar: o atendimento continua editável, salvável e finalizável quando o serviço externo falhar.

## 6\. Modal de informações cadastrais

Criar `CompanyDetailsDialog.jsx` como diálogo secundário sobre o modal de atendimento, utilizando o design system e adaptando `PanelDialog` quando necessário. O atendimento original permanece montado, sem reset do formulário, foco/cursor, rascunho, históricos ou rolagem. Usar estratégia segura de top layer/foco; Escape, backdrop e Fechar do modal secundário não podem fechar ou finalizar o atendimento principal.

Visual: largura desktop de referência entre 760 e 960 px, limitada à viewport; cabeçalho com ícone Building2/Info, título `Informações cadastrais`, razão social, CNPJ formatado, nome fantasia e situação cadastral quando informada. Tabs ou navegação horizontal acessível, conteúdo interno rolável, rodapé com fonte BrasilAPI, data/hora original da consulta, indicação de snapshot salvo, status de atualidade e fechamento. Reutilizar tokens #175676, #1FA697, slate e cores semânticas, Inter, cantos e transições já existentes. Não criar nova identidade visual.

Agrupar as propriedades reais da resposta nas seguintes seções:

|Aba|Conteúdo|
|-|-|
|Geral|CNPJ, razão social, nome fantasia, situação cadastral e motivo, datas, porte, natureza jurídica, matriz/filial, capital social e demais dados de identificação|
|Fiscal|Opções e datas do Simples Nacional/MEI, situação especial e regime\_tributario por ano quando retornado, qualificações e códigos pertinentes|
|Atividades|CNAE principal e todos os CNAEs secundários, com códigos e descrições|
|Endereço e contatos|Tipo de logradouro, logradouro, número, complemento, bairro, CEP, município/UF, país, telefones, e-mail e fax quando presentes|
|Sócios|QSA, nome, tipo, qualificação, data de entrada, documentos já mascarados, país, faixa etária e representante quando pertinentes e retornados|
|Outros|Propriedades adicionais não mapeadas, códigos e estruturas permitidas, sem descartar campos cadastrais úteis|

A resposta JSON particular mencionada pelo responsável ainda não foi fornecida. Usar a especificação oficial atual como referência e construir fixtures sintéticas, sem inventar retorno de cliente real. Fonte de esquema: https://github.com/BrasilAPI/BrasilAPI/blob/main/pages/docs/doc/cnpj.json e https://brasilapi.com.br/docs. Consultar o esquema novamente durante a implementação. Caso receba um JSON de exemplo autorizado, complementar o mapeamento sem alterar a arquitetura.

Exemplos de chaves conhecidas: `cnpj`, `razao\_social`, `nome\_fantasia`, `descricao\_situacao\_cadastral`, `data\_situacao\_cadastral`, `data\_inicio\_atividade`, `porte`, `natureza\_juridica`, `capital\_social`, `descricao\_identificador\_matriz\_filial`, `opcao\_pelo\_simples`, `opcao\_pelo\_mei`, `data\_opcao\_pelo\_simples`, `data\_exclusao\_do\_simples`, `data\_opcao\_pelo\_mei`, `data\_exclusao\_do\_mei`, `cnae\_fiscal`, `cnae\_fiscal\_descricao`, `cnaes\_secundarios`, `regime\_tributario`, `qsa`, `logradouro`, `numero`, `cep`, `municipio`, `uf`, `ddd\_telefone\_1`, `ddd\_telefone\_2`, `email`. Validar nomes e tipos no esquema atual; não assumir que todas essas chaves sempre aparecem.

Renderizar booleanos como Sim/Não/Não informado (distinguir false de null); zero é valor válido, inclusive capital social. Datas de calendário devem manter a data original sem deslocamento por timezone. Formatar moeda BRL quando numérica, CNPJ/CEP/CNAE e telefones como identificadores textuais; preservar zeros e letras. Exibir listas vazias como `Não informado` ou `Nenhum registro retornado`, sem afirmar inexistência absoluta. Tratar objetos aninhados e campos novos por apresentação genérica segura, com limites de profundidade/tamanho e sem interpretar HTML.

Disponibilizar cópia individual de campos úteis usando clipboard e feedback existente. Não inferir CRT, inscrição estadual, regime atual de IBS/CBS ou qualquer obrigação fiscal não comprovada pela resposta. O histórico de `regime\_tributario` deve ser rotulado pelo ano informado. Incluir observação discreta: dados cadastrais refletem a fonte e a data da consulta, não substituem verificação oficial atualizada.

## 7\. Arquitetura backend — BrasilAPI centralizada

Remover o fetch direto do navegador para a BrasilAPI e substituir por endpoint autenticado do DeskHub. Manter debounce de 800 ms, validação frontend e cancelamento/controle sequencial. Validar novamente o CNPJ no backend usando a mesma regra numérica e alfanumérica, sem remover letras válidas e sem converter em número. A documentação atual aceita 12 caracteres alfanuméricos e 2 dígitos verificadores numéricos. Validar eventual retorno 400 de um CNPJ localmente válido como rejeição/limitação do provedor, não alterar a validação local arbitrariamente.

Usar exclusivamente o endpoint fixo HTTPS `https://brasilapi.com.br/api/cnpj/v1/{cnpjNormalizado}`, com identificador validado e encode apropriado. Não aceitar URL/host do cliente, redirecionamentos arbitrários, HTML, payload excessivo ou resposta de CNPJ diferente. User-Agent explícito e honesto `DeskHub/3.3.3` (ou versão atual obtida da configuração), sem simular navegador, rotacionar IP ou contornar bloqueios. Definir timeout de rede inicial de 8 segundos, configurável, limite de tamanho de resposta (por exemplo, 512 KiB) e validação defensiva do JSON. Não bloquear o atendimento aguardando o serviço.

Contrato sugerido, adaptável ao padrão Express/Prisma atual:

* `POST /api/cnpj/lookup` com `{ cnpj, retry?: boolean }`: consultar cache ou provedor, retornar status tipado, CNPJ normalizado, `snapshotId`, razão social quando disponível, `fetchedAt`, origem cache/provedor e `retryAt` quando necessário. Não retornar dados societários completos nessa chamada de resumo sem necessidade.
* `GET /api/cnpj/snapshots/:id`: retornar o payload cadastral já armazenado para o usuário autorizado, sem acesso à BrasilAPI. `Cache-Control: no-store`.
* Endpoints atuais POST/PUT/finalize de atendimentos: aceitar a referência validada e persistir junto ao formulário. A API de detalhe retorna somente ID e metadados necessários, recuperando o payload completo sob demanda.
* Para legado finalizado sem snapshot, permitir consulta complementar manual com associação explícita e auditável de metadados, preservando o estado finalizado, CNPJ original, razão social original, textos e datas de abertura/finalização. Usar endpoint específico autenticado e idempotente se necessário; rotular `Consulta complementar posterior ao atendimento`. Não reabrir atendimento nem permitir atualização genérica de finalizados.

As respostas de erro devem possuir código interno estável, mensagem segura e data de nova tentativa quando pertinente. Diferenciar 400 inválido, 404 não encontrado, 429 limite local/provedor, 403 bloqueio externo, 503 indisponibilidade e 504 timeout conforme semântica da API. Não repassar HTML do WAF, corpo integral de erros externos ou stack trace ao navegador. Não divulgar se um snapshot pertencente a outra conta existe.

## 8\. PostgreSQL — snapshots históricos e cache persistente

Criar migration única, aditiva e revisável, mantendo integralmente as 21 migrations da base v3.3.2. Se a base estiver exatamente nessa condição, a instalação deverá passar para 22 migrations. Confirmar o número efetivo antes da implementação. Não executar backfill por chamadas externas.

### 8.1. Modelo de dados

Proposta a ser ajustada à nomenclatura real do Prisma:

* `CnpjSnapshot`: ID UUID; proprietário `userId` (obrigatório, FK); CNPJ normalizado textual; `payload` JSONB com dados cadastrais permitidos e validados; `fetchedAt`; `provider`; `schemaVersion`. Índice por proprietário, CNPJ e data de consulta. Snapshots bem-sucedidos são imutáveis; uma consulta nova pode criar outra fotografia. Não sobrescrever snapshots históricos compartilhados por atendimentos.
* `Attendance`: relação opcional por `cnpjSnapshotId`, mais `cnpjSnapshotAttachedAt` quando necessário para distinguir consulta original de vínculo posterior. O nome e CNPJ existentes continuam disponíveis e pesquisáveis. Eventual metadado persistido de última tentativa deve ser pequeno, separado de `companyName` e validado; falhas não constituem snapshots cadastrais.
* Estruturas pequenas para cache negativo, estado de proteção do provedor e contabilização de chamadas externas/leases. Utilizar PostgreSQL, sem Redis ou serviço pago. Separar o estado de falha e contadores do payload histórico.

O backend deve verificar transacionalmente que o snapshot pertence ao mesmo usuário do atendimento e contém o mesmo CNPJ normalizado; não confiar em `userId`, razão social ou payload arbitrário enviados pelo cliente. Quando o snapshot for vinculado em atendimento em progresso, derivar `companyName` do payload validado, quando disponível, sem substituir por avisos. Garantir que a relação não permita vínculo entre usuários, inclusive administradores. Aplicar FK, índices e regras de exclusão adequadas. Se possível, reforçar a propriedade também no esquema relacional sem comprometer a compatibilidade com linhas antigas de `userId` nulo.

O mesmo snapshot poderá ser reutilizado por vários atendimentos do mesmo usuário enquanto elegível para cache. Ao alterar para outro CNPJ, remover vínculo e metadados anteriores; o snapshot antigo continua preservado se referenciado por outro atendimento. Abrir atendimento já vinculado não consulta a BrasilAPI, mesmo depois de expirar o período de cache. Em novos atendimentos, um cache expirado pode gerar nova consulta, sem alterar fotografias anteriores.

Não replicar o JSON completo em cada linha Attendance. Não incluir payload na listagem diária, resultados Deep Search, contadores KPI, endpoints que retornam todos os atendimentos, logs ou localStorage. O detalhe cadastral deve ser obtido sob demanda. Preservar funcionamento da tabela `dh\_search`, dos índices e trigger da versão 3.3.1; a alteração legítima de companyName deve manter a busca sincronizada.

### 8.2. Cache e retenção

* Sucesso válido: 30 dias para reutilização em novos atendimentos, configurável. Não expirar automaticamente vínculos históricos.
* 404 confirmado: cache negativo por 10 minutos, configurável; nunca confundir com erro temporário ou indisponibilidade.
* 503, 5xx, timeout, JSON inválido e falha de rede: não armazenar como resultado cadastral negativo ou positivo. Registrar apenas metadados de proteção e diagnóstico.
* 403 e 429: armazenar o período de proteção, não o erro como cadastro de empresa.
* Não varrer CNPJs antigos, não atualizar periodicamente todos os registros, não consultar em massa na abertura da página, nem criar atualização automática em background.
* Cache por proprietário e CNPJ normalizado. Deduplicar simultâneos do mesmo proprietário/CNPJ. Não permitir a leitura dos snapshots de outra conta. Definir limpeza de órfãos não vinculados após período de retenção documentado (proposta: 30 dias após deixar de ser elegível ao cache), sem remover fotos referenciadas. Definir política segura de exclusão do usuário e dos dados vinculados, respeitando a finalidade e a retenção do sistema.

### 8.3. Privacidade e dados de terceiros

O objetivo é consultar os dados cadastrais úteis ao atendimento, não formar uma base de pessoas físicas. Preservar os campos permitidos retornados pela fonte, inclusive estruturas adicionais pertinentes, com minimização de dados e transparência. Não tentar descobrir partes ocultas de documentos. Manter CPF de sócio/representante mascarado quando a fonte já entrega assim; se houver documento pessoal integral inesperado, mascarar ou excluir antes de persistir/exibir conforme finalidade e política do projeto. Não armazenar credenciais, tokens ou informações pessoais claramente desnecessárias em campos inesperados.

Aplicar validação, limites, autenticação, autorização por proprietário, renderização de texto seguro e proteção de backups. Não registrar CNPJ completo ou payload em logs diagnósticos desnecessários. Não enviar dados cadastrais para IA, telemetria externa ou serviços de terceiros adicionais. Documentar retenção, fonte, data da consulta e limitações. Não declarar conformidade legal integral apenas pela implementação técnica.

## 9\. Governança de requisições à BrasilAPI

### 9.1. Referências e premissas

* Documentação: https://github.com/BrasilAPI/BrasilAPI/blob/main/pages/docs/doc/cnpj.json.
* Termos: https://brasilapi.com.br/#termos-de-uso e https://github.com/BrasilAPI/BrasilAPI.
* Limites/uso: https://github.com/BrasilAPI/BrasilAPI/issues/667 e https://github.com/BrasilAPI/BrasilAPI/issues/835.
* Comportamento de User-Agent: https://github.com/BrasilAPI/BrasilAPI/issues/826.

Não existe cota fixa universal publicada para esse endpoint nas referências consultadas. O mantenedor recomenda identificação descritiva da aplicação, cache e tráfego orgânico; bloqueios podem vir da infraestrutura externa. A documentação desaconselha cachear 503 como dado cadastral. Conferir novamente as políticas vigentes antes da implementação. Nunca prometer que limites internos garantem ausência de bloqueio.

### 9.2. Limites preventivos configuráveis

|Parâmetro|Valor inicial|
|-|-:|
|Máximo de chamadas externas em janela móvel de 60 segundos|10|
|Máximo de chamadas externas em janela móvel de 24 horas|200|
|Concorrência externa global|1|
|Intervalo mínimo entre inícios de chamadas|3 segundos|
|Timeout de uma requisição externa|8 segundos|
|Debounce frontend|800 ms|
|Cache positivo|30 dias|
|Cache negativo de 404|10 minutos|

Os limites são do DeskHub, não da BrasilAPI. Expor configuração no backend/ambiente, com defaults, validação e documentação. Não aumentar valores automaticamente ao encontrar bloqueios. Aplicar todos os limites cumulativamente; cache local não consome cota externa. Usar também proteção razoável de entrada autenticada por usuário contra spam e monopolização, sem penalizar o uso normal do cache.

### 9.3. Fluxo e concorrência

1. Validar sessão e CNPJ.
2. Consultar vínculo existente ou cache autorizado; retornar hit imediatamente, mesmo durante bloqueio externo.
3. Consultar cache negativo e cooldown; se ainda vigente, retornar status e `retryAt` sem chamada externa.
4. Deduplicar requisições em andamento para o mesmo proprietário/CNPJ. Uma mudança de CNPJ ou cancelamento no navegador não deve associar a resposta anterior ao novo formulário.
5. Obter atomicamente permissão do governador de tráfego, considerando contadores de janelas móveis, intervalo mínimo, breaker e concorrência global. Reservar uma tentativa antes do envio. Manter contadores/estado no PostgreSQL, compartilhados e persistentes após reinício do Docker, sem condições de corrida entre instâncias. Pode usar transação e locks/leases curtos; não manter transação de banco aberta durante a chamada HTTP. Documentar liberação da lease e recuperação após crash. Contabilizar conservadoramente tentativas reservadas que podem ter sido despachadas; não zerar contador por falha.
6. Fazer somente uma chamada externa por ação efetiva, com timeout. Validar tamanho, HTTP, JSON e identidade do CNPJ.
7. Persistir snapshot ou estado de proteção conforme resultado; liberar a lease. Entregar resumo e metadados, nunca preencher formulário obsoleto.

Se o próximo slot for próximo, admitir espera curta e fila limitada (referência: até 5 segundos de espera e até 5 entradas locais por instância, com limite global efetivo). Se a capacidade estiver esgotada ou a espera for maior, responder imediatamente com estado pausado e horário de nova tentativa. Não manter fila ilimitada, conexões penduradas por minutos, nem bloquear a UI. Um contador diário cheio deve resultar em liberação explícita no horário em que a janela móvel permitir, não em timeout de horas.

Deduplicação pode combinar single-flight local e coordenação persistente por lease; provar que requisições simultâneas, múltiplas abas e reinício não provocam excesso de tráfego. Não fazer compartilhamento de payload entre usuários para economizar requisições. Logs/medição somente agregados e códigos de erro sanitizados, com retenção limitada.

### 9.4. Falhas, backoff e circuit breaker

* 200 com CNPJ correspondente e dados cadastrais úteis: validar, persistir, vincular e informar sucesso. Resposta vazia, inválida ou de CNPJ diferente nunca é aceita como cadastro correto. Caso haja dados úteis, mas razão social ausente, tratar como parcial e permitir abrir o modal.
* 400: classificar como entrada recusada pelo provedor, mesmo se a validação local já aceitou. Não insistir automaticamente.
* 404: cache negativo de 10 minutos, aviso e botão de retry com explicação do cooldown. O clique não deve ignorar a proteção nem criar chamadas duplicadas.
* 429 ou 403 de proteção: suspender novas chamadas externas imediatamente. Interpretar `Retry-After` em segundos ou HTTP-date quando disponível e respeitar o maior prazo aplicável. Sem indicação válida, backoff progressivo de 1, 2, 5 e 15 minutos, com pequeno jitter. Se persistir, manter proteção e informar o responsável; não contornar WAF/IP/UA.
* 5xx e falhas de rede/timeout: erro transitório, sem cache cadastral. Proposta: abrir breaker após 3 falhas transitórias consecutivas em período curto e suspender por 1 minuto, aumentando progressivamente se continuar falhando. 400/404 não contam como indisponibilidade global.
* Após cooldown, permitir uma única tentativa real solicitada pelo usuário em estado semiaberto. Sucesso restaura estado normal; falha reabre conforme política. Não criar retry automático infinito, sondagens periódicas ou reconsulta em background. Cache válido permanece acessível.
* Separar rate limit interno, erro externo e ausência de dados para que a UI possa orientar o usuário corretamente. Mostrar contagem/horário de espera no tooltip ou mensagem, sem exigir que o usuário permaneça com o modal aberto.

## 10\. Integração com o fluxo de atendimentos e rascunhos

Usar `useCompanyLookup` ou equivalente com identidade da sessão, CNPJ normalizado, sequência de requisição e AbortController. Consultar automaticamente somente após alteração efetiva para CNPJ válido completo e debounce, em atendimento editável, quando não houver snapshot correspondente. Não consultar automaticamente ao abrir atendimento existente, ao recuperar snapshot, mudar categoria, alternar modo de editor, copiar, digitar a tratativa, salvar ou finalizar. Para legado sem snapshot, consulta manual.

Cancelar/ignorar o resultado se o CNPJ, usuário, draftId, attendanceId ou contexto de edição mudar. Ao finalizar/fechar durante consulta pendente, não alterar um atendimento finalizado em segundo plano. Permitir que o backend conclua cache autorizado se já despachado, mas não gravar vínculo obsoleto. Se ocorrer finalização concorrente, manter os dados efetivamente vinculados antes da finalização e oferecer consulta complementar explícita, nunca modificar o texto finalizado.

Atualizar `AttendanceController.js` e `attendanceSession.js` com cuidado: os campos atuais são strings/nulos e `base` é usado no controle otimista. Incorporar a referência de snapshot e seus metadados sem enfraquecer a proteção contra concorrência/idempotência. Normalizar ausência versus null para rascunhos legados v2 e registros antigos; não transformar um campo ausente do cliente antigo em desvinculação indevida. Derivar metadados no servidor e incluir referência no fluxo de reconciliação. Validar CNPJ/snapshot novamente na gravação. Aplicar regras de conflito transacionais e não permitir que um snapshot de outra conta seja enviado por manipulação de JSON.

Rascunho: guardar apenas referência, nome e metadados mínimos necessários, nunca o payload integral de sócios/empresa no localStorage. O snapshot deve já estar persistido antes de referenciá-lo. Ao recuperar rascunho, consultar o próprio backend para dados locais se necessário, não a BrasilAPI. Preservar revisão, token/sessão, conflitos entre abas e proteção contra descarte incorreto. Se o snapshot deixar de existir, recuperar o restante do rascunho e indicar consulta complementar, sem perda de conteúdo.

Atendimentos antigos permanecem válidos. Sem migração de dados para preencher fotos inventadas. Não renomear razão social histórica nem alterar seus textos, status, timestamps ou números. Consultas complementares após encerramento têm data própria e rótulo distinto; se utilizar snapshot antigo de cache, indicar tanto a data da consulta original quanto a associação posterior. Não confundir dados atuais com fotografia da data do atendimento.

## 11\. Organização sugerida de componentes e serviços

Frontend, adaptar à estrutura atual:

* `editor/formatCommands.js`: comandos testáveis de seleção, ênfase, título, código e listas.
* `editor/formatKeymap.js`: keymap compartilhado, precedência e compatibilidade de teclado.
* `editor/EditorToolbar.jsx`, `AttendanceEditor.jsx`, `LinkEditorPopover.jsx`, `formattingParser.js`, `formattingDecorations.js`: evoluir sem duplicar a lógica existente.
* `editor/images/IconPicker.jsx`: seletor baseado no catálogo e `SolidIcon` existentes.
* `company/CopyCnpjButton.jsx`, `CompanyIdentity.jsx`, `CompanyLookupStatus.jsx`, `CompanyDetailsDialog.jsx`, `CompanyDetailsTabs.jsx`, `useCompanyLookup.js`, `formatCompanyData.js`.

Backend:

* `controllers/CnpjController.js`, `services/BrasilApiService.js`, `CnpjCacheService.js`, `CnpjRateLimiter.js` (incluindo breaker/coordenação), `lib/cnpj/validate.js`, `responseSchema.js` ou equivalentes coerentes.
* Rota autenticada, schema Prisma e migration aditiva. Não expor endpoint genérico de proxy.
* Atualizar seleção de campos de detalhe/listagem e salvamento sem quebrar contratos anteriores. Não alterar funcionalidade da Deep Search além da integração necessária para manter razão social e dados originais coerentes.

## 12\. Testes e critérios de aceitação obrigatórios

Escrever testes de reprodução antes das correções, unitários, integração HTTP/PostgreSQL e navegador. Não usar o ambiente real. Testar o provedor via servidor/mock controlado e relógio injetável, sem tráfego em massa para a BrasilAPI. Uma demonstração externa autorizada e pontual pode ser feita após validação, respeitando os mesmos limites; não é condição para exercitar erros e concorrência. Não fingir execução de testes não realizados.

### 12.1. Editores

* Ctrl+B e botão produzem exatamente `\*\*texto\*\*`; Ctrl+I e botão produzem `\*texto\*`; seleção inteira, parcial, invertida, mista, sem seleção, delimitadores vazios, repetição, saída do estilo, começo/meio/fim do documento.
* Combinação de ênfases, links em negrito/itálico, ícones em ênfase, lista multilinha, caracteres escapados, URL com parênteses, código protegido, Unicode/emoji, delimitador incompleto, texto com linhas vazias.
* Título linha inteira e múltiplas linhas, alternância, seleção que termina no início da próxima linha; conservar estilo H3 anterior.
* Inserção/edição/remoção de link, URL inválida, cancelar popover, documento obsoleto, seleção/foco restaurados e undo/redo.
* Listas, conversão, remoção, continuação, item vazio, Enter/Shift+Enter, precedência de autocomplete e atalhos que não afetam outros campos.
* Todas as 20 entradas do seletor, pesquisa por acentos, item desconhecido, sintaxe exata, ícones sólidos, nenhum acesso externo e preservação da seleção.
* Botões de estado ativo, tooltips, teclado, foco, modos independentes, uma transação de histórico por ação. Confirmar Ctrl+Z/Y e Ctrl+Shift+Z conforme keymap/plataforma. Ambos os editores, tema claro/escuro.
* Testar Ctrl+A/C, cópia parcial, recorte, colagem, autosave, recuperação, finalização e comparação byte a byte do texto esperado (com a normalização de quebras já utilizada pela aplicação). Não aceitar texto HTML/SVG como substituto do Markdown.

### 12.2. CNPJ e interface cadastral

* Botão dentro do input antes do validador, CNPJ vazio/inválido/incompleto/válido, numérico/alfanumérico, máscara, letras e zeros à esquerda, sucesso/falha do clipboard. Nenhuma consulta ao copiar.
* Nome muito longo, sem espaços, truncamento, Info/Refresh visível, categoria e X/Fechar preservados; desktop e mobile. Info sólido, spinner, retry, estados semânticos e toasts sem duplicação.
* Modal sobre modal, abas e conteúdo de todos os grupos, campos desconhecidos permitidos, nulos, booleano false, zero, listas vazias, dados aninhados, datas, moeda e identificadores. Abrir/fechar por teclado e manter modal de atendimento, foco e estado dos editores.
* Dados previamente armazenados abrem sem tráfego externo, mesmo com TTL expirado. CNPJ diferente desvincula foto antiga. Alterar apenas máscara não consulta. Resposta atrasada não sobrescreve cliente novo. Consulta pendente não bloqueia salvamento/finalização.
* Legado sem foto, consulta manual, preservação de razão social histórica, associação complementar pós-finalização com data correta, sem reabrir/alterar atendimento.

### 12.3. Backend, cache e concorrência

* 200 completo e parcial; identidade divergente, JSON malformado, corpo excessivo, 400, 404, 403, 429, 500, 503, timeout, desconexão; mensagens seguras e sem erro persistido em companyName.
* Cache hit antes/depois de TTL, cache negativo e retryAt, cache acessível com breaker aberto, backoff e jitter, Retry-After válido/inválido, recuperação semiaberta, sem retries automáticos em loop.
* Duas ou mais requisições simultâneas para mesmo CNPJ/proprietário geram uma chamada externa; CNPJs diferentes obedecem intervalo/concorrência. Testar janelas de minuto e 24h nas fronteiras, quota esgotada, reinício e duas instâncias simuladas/isoladas, recuperação de lease e atomicidade. Nenhuma chamada ultrapassa os limites definidos, inclusive após falhas; hits não consomem cota.
* Usuário A não acessa ou vincula snapshots de B, inclusive por UUID conhecido, CNPJ igual, POST manipulado ou administrador. Sem IDOR. CNPJ vinculado tem de corresponder ao formulário e ao snapshot. Validação de esquema, tamanho, SSRF, XSS, campos inesperados, documentos pessoais mascarados, sem payload em logs ou respostas de listagem.
* Snapshot imutável, reuso, nova fotografia após TTL, alteração de CNPJ, exclusões e limpeza de órfãos sem perda de histórico referenciado. Atualização de companyName mantém Deep Search e trigger funcionando.
* Rascunhos v2 sem novo campo, autosave, resposta perdida, retry idempotente, conflitos de base e alterações em outra aba. Snapshot não autorizado deve falhar de forma segura sem destruir rascunho.

### 12.4. Banco, regressão e desempenho

* Instalação vazia, upgrade de cópia sintética da 3.3.2 com 21 migrations, restauração isolada de backup e nova migration. Conferir checksums anteriores intactos, quantidade de registros, textos, CNPJs, usuários, KPIs, preferências e índices históricos. Nenhum dado original é removido ou alterado indevidamente.
* Executar `npm test` frontend/backend, lint, build Vite, testes de integração e navegador em Chromium e Firefox ESR. Conferir Compose, Prisma generate, `npm run db:check`, `npm run db:deploy` e `prisma migrate status` em banco isolado. Verificar compatibilidade com Dockerfile real quando possível; informar limitação de infraestrutura separadamente.
* Regressão integral dos recursos publicados em 3.2.1, 3.3.1 e 3.3.2. Não perder formatação de título, lista multilinha, links, ícones sólidos, rascunhos, clipboard, CNPJ alfanumérico, KPIs, histórico e Deep Search.
* Medir latência de comandos/seleção em tratativas extensas (inclusive amostra anterior de 57.600 unidades UTF-16) e custo de cache/snapshot e listagem. Não carregar payload completo em cada cartão nem reprocessar parser a cada movimento se o documento não mudou. Comparar com a base, registrar ambiente, p50/p95 quando possível e gargalos reais.
* Validar resoluções 1920×1080, 1366×768, 768 e 390 px, temas claro/escuro, reduced motion, teclado e leitores de tela. Quando não houver Windows/Linux/ABNT2/macOS real disponível, reportar a limitação e indicar homologação local; não alegar validação inexistente.

## 13\. Etapas de desenvolvimento e gates

1. Auditoria da base, reproduções e testes existentes.
2. Comandos do editor, keymap e barra compartilhada.
3. Links, listas, título e composição de estilos; estado ativo e integração CodeMirror.
4. Seletor dos 20 ícones e regressão do Markdown.
5. Migration aditiva, modelos Prisma e integração de snapshots com atendimentos/rascunhos.
6. Serviço BrasilAPI, cache, governança, autorização e testes de falhas.
7. Botão de copiar dentro do input, cabeçalho, estados, modal cadastral e consulta de legados.
8. Integração completa, testes de concorrência, compatibilidade, desempenho e validação visual.
9. Documentação, revisão de escopo e preparação da release 3.3.3.

Criar branch de trabalho `release/3.3.3` ou equivalente coerente, com commits claros por etapa. Não mover, sobrescrever ou excluir tags publicadas, nem fazer force push. Se uma etapa revelar decisão incompatível com dados existentes ou sintaxe externa não confirmada, documentar, preservar comportamento seguro e apresentar a limitação. Não encerrar com mockup sem lógica ou testes ausentes disfarçados de aprovação.

## 14\. Documentação, atualização segura e homologação

Preparar versão 3.3.3 nos manifestos/lockfiles aplicáveis, CHANGELOG, README, relatório `RELEASE-3.3.3.md` e guia `docs/ATUALIZAR-3.3.3.md`. Incluir arquitetura do cache, política de snapshots, contratos, configuração dos limites, códigos de erro, fontes oficiais, atalhos, privacidade, retenção, migrations, riscos e limitações.

Guia PowerShell de atualização local para `K:\\Projetos\\DeskHub`, partindo de v3.3.2 e 21 migrations validadas. Se a base local divergir, orientar a concluir/verificar a etapa anterior antes de prosseguir. Incluir árvore limpa, branch/tag/ancestralidade, confirmação do mesmo projeto Compose, pausa das escritas, backup pg\_dump -Fc fora do repositório, verificação SHA-256 e restauração isolada, conferência do diff das migrations, `db:check`, `migrate status`, deploy somente da nova migration pendente, recriação apenas dos serviços necessários, `prisma generate` e validação dos containers e versão. Preservar o volume nomeado `postgres\_data`.

Considerar o erro anterior de build Docker simultâneo. Preferir construir frontend e backend separadamente, com logs detalhados (`docker compose --progress plain build frontend` e equivalente para backend), reutilizando cache quando adequado. Se falhar, interromper o procedimento e diagnosticar, sem aplicar migration ou apagar volumes indiscriminadamente. Não assumir que o build do Windows já foi validado. Instruções de rollback separadas e rotuladas como opcionais, nunca parte obrigatória da atualização normal. O retorno de código deve considerar compatibilidade do schema aditivo e não reverter dados nem restaurar dump sobre gravações novas sem plano específico.

Ao entregar, informar:

* Checklist requisito por requisito dos dois módulos, com estados implementado/testado/pendente e evidências.
* Arquivos alterados, commits, migration nova e confirmação de checksums anteriores.
* Contrato e modelo final, valores de configuração e justificativas de desvios em relação a este roteiro.
* Testes executados, resultados reais, falhas e limitações, métricas de desempenho e evidências de preservação do Markdown e dos registros.
* Capturas comparativas da barra de estilização, estados ativo/inativo, seletor dos ícones, input CNPJ válido/inválido/vazio, cabeçalho com razão social longa, loading/erro/retry e modal cadastral nas abas, claro/escuro e desktop/mobile. Usar somente dados fictícios, sem dados reais de clientes.
* Testes manuais de homologação no sistema externo para sintaxes combinadas que ainda não puderam ser verificadas.
* Guia de atualização e retorno de código, sem solicitar que o responsável execute rollback quando não necessário.

Preparar a publicação, mas não alterar a main/tag/releases definitivas antes de apresentar os resultados e obter autorização expressa do responsável, caso ainda não tenha sido concedida. Não considerar a entrega homologada apenas porque o código compila.

## 15\. Critério final de conclusão

O módulo de editores só estará completo quando todos os botões/atalhos previstos realmente alterarem o Markdown correto nos dois editores, com seleção, histórico e persistência preservados. O módulo cadastral só estará completo quando o botão de cópia estiver dentro do input antes do validador, as consultas forem centralizadas/protegidas, os dados úteis estiverem vinculados e persistidos, o modal funcionar sem nova chamada externa, os estados de erro/retry forem honestos e todo o fluxo preservar os atendimentos existentes.

Se não for possível cumprir algum requisito, apresente a evidência e a limitação explicitamente. Não marque o item como concluído apenas por existir código relacionado. Não omita pendências nem adote decisões silenciosas que mudem a finalidade acordada.

FIM DA ESPECIFICAÇÃO INTEGRAL — DESKHUB 3.3.3 — SEÇÕES 1 A 15.

