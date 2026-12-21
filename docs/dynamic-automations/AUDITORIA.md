# DeskHub · Dynamic Automations
## Auditoria da 3.6.1 local e decisão de arquitetura para a possível 3.7.0

**Decisão recomendada — ampliar o contrato de dados do motor atual.** O cenário completo é inviável hoje. A primeira etapa funciona. O salto maior é fazer um resultado sobreviver ao intervalo entre duas ações humanas e continuar vinculado ao trecho certo, inclusive depois de recuperar um rascunho. Trocar o canvas ou cadastrar centenas de condições deixaria essa lacuna aberta.

[Decisão sobre as oito tecnologias](TECNOLOGIAS.md) · [Pranchas de design · 11 telas](wireframes.html) · [Versão para revisão em PDF](wireframes.pdf)

Base examinada em `.worktrees/360`, branch `codex/automacoes-3.6.0`, HEAD `4c09677` **mais o conteúdo local**, incluindo arquivos ainda fora do commit. Os dois package.json indicam 3.6.1. O hash do commit isolado não reproduz esta auditoria. Análise estática, testes Node e ensaio sintético em memória. Sem consulta ao banco operacional, ensaio com dados profissionais, validação de produção ou alteração da aplicação. As telas ilustram propostas.

## 1 · O que é possível configurar hoje

1. Criar ou escolher o atalho ativo e compatível com o tipo de atendimento com a descrição `rejeição XXX em NF-e`. Cadastrar no Hub o modelo base usando o seletor para as variáveis existentes. Digitar chaves à mão produz texto literal.
2. Em Automações e Hub, associar o gatilho de atalho ao registro escolhido. Adicionar ação em Tratativa Final, substituir conteúdo, origem Hub, escolher mensagem fixa. Encadear ação em Descrição, selecionar texto, alvo XXX, primeira ocorrência, fim. A própria seleção dá foco. Conferir a confirmação se houver conteúdo anterior. Validar, simular e ativar.
3. O preenchimento do atalho precede os blocos. No ensaio, o intervalo [9,12) selecionou só XXX. O modelo `Olá {{cliente}}` manteve o vínculo [4,15) e resolveu para “Olá Ana”.
4. Um fluxo separado de confirmação de Descrição pode reagir ao sair do campo. Uma variável de campo devolveu “rejeição 528 em NF-e”, a transformação de primeiro termo devolveu “rejeição” e a concatenação direta produziu “rejeicao-rejeição 528 em NF-e”. Ao trocar para 539, o erro de composição se repetiu. Uma mensagem com comando rejeicao-528 e ID z existia na amostra. Usar esse comando como referência retornou “Item do Hub indisponível. Escolha outro.”. Usar origem output retornou “Origem inválida.”.
5. Faltam captura configurável, saída referenciável, consulta exata calculada, associação entre eventos e atualização segura do par código/resolução. Um texto com dois nomes inéditos entre chaves não cria esses vínculos. O ensaio exercitou o plano de foco e os valores, sem digitar em navegador real.

## 2 · Matriz funcional

**F** Implementado e funcional · **P** Implementado parcialmente · **A** Existente na arquitetura, mas indisponível na interface · **N** Não implementado · **I** Incompatível com a arquitetura atual. Nenhum caso exige A ou I. A existência de um trace não constitui uma porta de saída escondida. Complexidade incremental B baixa, M média, A alta. P0 caminho crítico, P1 completar a experiência, P2 opcional. As referências remetem ao inventário abaixo.

|#|Recurso|Estado|Evidência|Limite atual|Mudança recomendada|Complexidade|Impacto|Prioridade|
|---|---|---|---|---|---|---|---|---|
|1|Ler campos compatíveis|F|E1–48,214 V D|Seis campos, editores em texto fonte|Declarar fonte ou resolvido|B|Fidelidade|P0|
|2|Campo como variável|F|E98,214 V T1|Definição salva do usuário|Oferecer também referência local|B|Reuso|P0|
|3|Parte específica|P|R44–54,173–223 T1|Localiza e seleciona literal sem exportar trecho|Retornar texto e intervalo|M|Extração|P0|
|4|Números, palavras e trechos|P|E219–229 D|Primeiro termo, sem captura geral|Métodos com ocorrência e limites|M|Identificadores|P0|
|5|Transformar e concatenar|P|E76–104,215–229 V T1|Caixa, trim, primeiro termo, composição limitada|Compor fontes tipadas e formatar|M|Reuso|P1|
|6|Parâmetros dinâmicos|P|C74,227 R56–102 T1|Variável à esquerda e em conteúdo, comparação direita e alvo literais|Seletor tipado em ambos os lados|M|Condições|P0|
|7|Consultar Hub dinamicamente|P|S17–48 R70–102 T1|Conteúdo vivo por ID escolhido, sem chave calculada|Resolver entidade e chave|M|Catálogo|P0|
|8|Mensagem por comando calculado|N|H R70–102 D T3|Busca manual por relevância, execução por ID|Índice exato com cardinalidade|M|Precisão|P0|
|9|Reter resultado de consulta|N|R101,224–288 M|Pode escrever no editor, inexiste resultado endereçável|Saída tipada e publicação seletiva|A|Persistência|P0|
|10|Saída entre blocos|N|E238–383 R138–288 S136–152 D|Trace apenas diagnóstico|Mapa por nó e porta|A|Motor|P0|
|11|Resultado como origem|N|C74–127 S147–150 D|Partes de texto, variável, Hub, modelo|Referência estável validada|M|Editor|P0|
|12|Recálculo|P|E187–237 U177–198 T1|Reavalia valores locais sem invalidar consultas dependentes|Índice de dependências e confirmação|A|Consistência|P0|
|13|Trecho da Tratativa|P|E139–175 R173–278 B T1|Troca literal, seleção ou vínculo. Sem propriedade de resultado|Slots vinculados e proteção de edição|A|Integridade|P0|
|14|Confirmação manual|P|U53–59,165–175 F T1|Foco e blur em quatro campos, sem proveniência completa|Evento com origem, versão e escopo|M|Disparos|P0|
|15|Autosave e recuperação|P|M Q T4|Spans e ran v1 sobrevivem, faltam dependências de saídas|Metadados v2, revisão e restauração|A|Continuidade|P0|
|16|Simular e validar|P|E238–399 S I T1–2|Simula recursos v1, sem portas e sequência entre eventos|Inspeção por nó e cenários sequenciais|A|Confiança|P0|

### Evidências e limites da verificação

Caminhos relativos à cópia local. E, R, U, C, V, B e I ficam em `frontend/src/automation/`. Números indicam linhas desta cópia.

- **E** engine.js. fields, gatilhos manual, shortcut, create, confirm, lookup, ações de escrita, seleção e foco. validateVariables, checkSpans, shiftSpans, resolve, valuesFor, validate, validateGroup e binding. Nativas cliente, cnpj, ticket, data, hora, usuario. Condições all/any, inclusive horário, dia, preenchimento, texto e estado de edição. Grafo por first, next, no, end. Valida alcançabilidade, ciclos, tipo, ordem e foco por caminho. SHA-256 idêntico a backend/src/lib/engine.mjs no exame local, início 9927EA0B8D3A.
- **R** run.js. readMeta, snapshot, match, condition, compose, prepare. Trabalho em cópia, preset antes do percurso, ordenação, ran, conflitos, avisos e plano de foco. Seleção por ocorrência literal. O output de compose em editores representa o fragmento resolvido. Em campos curtos retorna text e spans sem output. O trace não garante sequer o valor final de um campo. Conteúdo vazio preserva o campo em R234, comportamento perigoso para uma resolução antiga.
- **U** useAutomation.js 31–198. Relógio de 15 s, execute recarrega studio, filtra fluxos ativos, confere sessão e requisição, captura seleções, confirma substituição e aplica. apply reinicia a base de foco. revert mantém um antes/depois e recusa desfazer após edição posterior. Histórico de execução é transitório. ran registra execução única, sem livro de resultados.
- **F** frontend/src/Attendances.jsx 370–493, 920, 1014–1182. Confirmação nos inputs nome, descrição, CNPJ e ticket. Lookup, cópia por output e finalização com snapshot. **B** bindings.js 21–102 e frontend/src/features/attendances/editor/AttendanceEditor.jsx. Decorações, prévia, seleção CodeMirror, insert e writeEditor. Edição sobreposta remove o vínculo atingido. Desfazer textual e reversão de automação têm responsabilidades distintas.
- **C** Controls.jsx Choice ainda usa select, Parts e Inspector delimitam as origens. **V** Variables.jsx 41–188 expõe os tipos. **I** Simulator.jsx 64–155 chama prepare com amostra, mostra trace, ignorados, campos, variáveis, foco, erros e confirmações. Builder.jsx coordena o estúdio, Canvas.jsx 104–108 desenha SVG próprio. graph.js redirect, without, moveLinear e safeTarget operam sobre as conexões atuais.
- **S** backend/src/routers/studio.js library, validateShape e parse 17–212. Lê por userId inclusive DescriptionShortcut, modelos e catálogo completo, omite emojis arquivados. Aceita version 1, if/action, draft/live e grava com revision. **H** searchHub.js 8–48 e Picker.jsx atendem pesquisa humana. backend/src/lib/templateBindings.js bind e checkCommand 5–52 protegem vínculos e limitam duplicatas novas por catálogo e dono com trava transacional. Duplicatas antigas podem permanecer.
- **M** backend/prisma/schema.prisma 47–143,312–318. AutomationStudio por userId, configuration Json, revision e updatedAt. Attendance.automationMeta Text opcional. Message, Emoji, Shortcut (rota), Link possuem command opcional. backend/src/lib/attendanceMeta.js validMeta 2–63 restringe versão e chaves, preserva contexto e valida spans e congelamento. backend/src/controllers/AttendanceController.js 7–86 usa validMeta e compara a base de edição. A revisão xmin exibida na listagem e usada na exclusão não substitui essa comparação.
- **Q** frontend/src/lib/attendanceSession.js stage, record e persist, attendanceDraftStorage.js e reconcile.js matches, reconcile e resumed. Fila de gravação, criação, atualização e recuperação com comparação de cópias. Debounce de 1,5 s em F. Um resultado assíncrono precisa respeitar também a edição ainda sem gravação.
- **D** ensaio reproduzível no apêndice. **T1–4** em frontend/tests. Executados juntos com node --test, **16 passaram**, sem pulos. T1 automation.test.js (7, incluindo preset, foco, referências, composição, snapshot e limites), T2 graph361.test.js (1, sequência e ramos), T3 hub361.test.js (1, ordenação manual), T4 draft.test.js e recovery361.test.js (7, rede, abas, revisão, recuperação com vínculos e ran). backend/tests/studio360.test.js contém teste de paridade e integração por navegador, lido e não executado nesta rodada. Testes existentes não cobrem a arquitetura futura.
## 3 · Arquitetura proposta

### Um fluxo, dois eventos curtos, nenhuma espera em segundo plano

Estender prepare, mantendo um único interpretador para execução e simulação. Dividir a definição lógica em entradas nomeadas com primeiro nó próprio. V1 equivale a uma entrada. A confirmação associada exige ativação daquele fluxo naquele atendimento. Não ligar a última ação do atalho de volta ao início. Isso evita ciclos e dispensa processo esperando digitação.

|Momento|Operação proposta|Estado observável|
|---|---|---|
|Configuração|Declarar duas saídas publicáveis, codigo_rejeicao e resolucao_rejeicao. No modelo do Hub inserir dois espaços vinculáveis pelo seletor e associá-los às saídas no bloco de aplicação.|O modelo pode ser reutilizado com outros fluxos. Nomes ilustrativos, IDs internos estáveis.|
|Atalho|Aplicar preset e mensagem fixa por ID, preservar vínculos próprios do modelo, associar os dois espaços e selecionar XXX. Confirmar substituição anterior uma única vez.|Criar instância no atendimento, com slots pendentes sem valor. Cancelar não deixa meia operação.|
|Digitação|Marcar a dependência alterada por ação humana. Ao primeiro desvio, sinalizar resultado anterior desatualizado e retirá-lo da projeção para cópia. Não consultar.|Ao voltar ao original antes de confirmar, restaurar a projeção ainda válida.|
|Confirmação|No blur com mudança real, capturar a versão da edição. Extrair primeiro grupo de dígitos entre “rejeição ” e “ em NF-e”, exigindo conteúdo integral numérico no trecho.|Saída textual 528. Delimitadores e regra são dados configurados no bloco.|
|Consulta|Compor prefixo literal rejeicao- e porta de texto. Procurar Mensagem por igualdade de comando normalizado.|Uma correspondência publica conteúdo estruturado. Saídas adicionais item e comando.|
|Aplicação|Publicar o par na mesma operação e projetar slots ainda ligados. Não reaplicar modelo, mudar foco ou anexar no final.|O atendimento mantém toda edição externa aos slots.|
|Nova confirmação 539|Invalidar geração 528, processar só descendentes e substituir as duas projeções. Resposta tardia de 528 é descartada.|Uma orientação atual, sem repetição. 629, 180 ou novo comando usam a mesma definição.|
|Rascunho e fim|Recuperar versão, vínculos e valores aceitos. Se pendente, oferecer recalcular explicitamente. Congelar texto resolvido e valores na finalização.|Reabrir finalizado nunca consulta nem reprocessa o fluxo.|

**Exemplo de aceitação**, com mensagens A e B fictícias para testar composição, sem orientação fiscal real.

> Olá, tudo bem?
>
> Conforme conversamos, verificamos que a nota fiscal apresentou a rejeição **528**.
>
> Orientação realizada:
>
> **Mensagem A**
>
> Retorno combinado às 15h. *(inserção manual)*
>
> Se precisar de qualquer coisa, estamos à disposição!

Após 539, apenas **528 → 539** e **Mensagem A → Mensagem B**. O teste deve comparar o restante byte a byte, incluindo quebras, seleção e outros vínculos. Se o usuário editou A, preservar como texto manual, sinalizar divergência e oferecer comparar, manter desvinculado ou religar com confirmação. Nunca tentar reconhecer o texto pela semelhança. Se houver divergência de um par obrigatório, aguardar decisão antes de publicar o par ou permitir o uso daquele resultado como confirmado.

### Contrato mínimo e responsabilidades

- **Definição**. Fluxo com id, revisão publicada, entradas, slots declarados e nós. Nó com id imutável, kind, parâmetros específicos, inputs tipados, portas de saída e conexões por porta. Label e nome amigável podem mudar. Duplicar gera IDs novos e remapeia apenas as referências internas copiadas. Preservar if, next/no e end por adaptador. Excluir com destinos múltiplos exige reconexão visual.
- **Origem comum**. União discriminada de literal, campo (fonte ou projeção), variável, resultado (nodeId, portId), conteúdo fixo do Hub (entidade, id) e composição ordenada de partes. Restringir recursão, validar tipos de destino. Texto, identificador textual, booleano, número, conteúdo com vínculos e referência de item são tipos distintos. Número só por conversão explícita. Não converter 005 em 5. Diferenciar ausente de zero, falso e texto vazio intencional.
- **Execução**. Capturar formulário, tipo, seleções, fuso, relógio único, sessão, geração, revisão do fluxo e biblioteca autorizada. Avaliar plano em memória com mapa por nó e porta, orçamento, caminho e propostas de alteração. Cada consumidor lê saídas produzidas naquela execução. Trace derivado, separado de valores operacionais. Referências entre eventos somente por slot publicado. Dados de um atendimento nunca alimentam outro.
- **Resultado**. Estado por nó, entradas utilizadas, saídas, próximo destino, avisos, alterações, foco e seleção. Um executor por tipo registrado no motor existente. Nenhuma expressão livre. Mesmo resolvedor na prévia, cópia, execução, recuperação e snapshot. Efeitos somente no adaptador de aplicação após validar o plano inteiro.
- **Commit**. Antes de aplicar e depois de confirmar, confrontar sessão, dono, atendimento ou draftId, geração, revisão do conteúdo e do fluxo, seleção relevante e situação editável. Se divergirem, descartar o plano e oferecer recalcular. Aplicar formulário e metadados juntos, uma transação por editor protegida de eventos recursivos, uma entrada de desfazer e uma gravação consolidada pela fila. Desfazer restaura valores, spans, slots, instância e foco quando seguro, invalida resposta pendente e recusa atravessar edição posterior. Conflito remoto preserva cópia recuperável para comparação. Falha de rede não significa gravação confirmada.

### Catálogo de blocos e painéis

|Bloco|Configuração no inspetor|Saídas e regras|
|---|---|---|
|Extrair|Origem comum, método, delimitadores literais, ocorrência primeira/última/n, intervalo ou tamanho, nome e prévia|Texto, encontrado e intervalo. Grupos numéricos, palavras Unicode, entre, antes, depois, fatia. Índices de interface por caracteres, converter a offsets UTF-16 do editor sem quebrar pares. Delimitador vazio inválido. Sem regex livre.|
|Transformar|Origem ou partes, operação, argumentos aplicáveis, nome, antes/depois|Concatenação, substituir literal, caixa, trim, primeiro nome, só dígitos e máscaras permitidas. Preservar zeros e impor limite antes de expandir.|
|Definir variável|Nome, origem, escopo temporário ou slot declarado, tipo e política de ausência|Alias local por padrão. Publicação no fim do plano, vinculável ao modelo. Sem criação de globais por execução.|
|Consultar Hub|Entidade, ID ou comando, valor, saída, rotas de ausência, ambiguidade e erro|Conteúdo, item, comando usado, estado. Para ID usar Picker. Para comando usar composição. Nenhuma busca por aproximação.|
|Múltiplos casos|Valor escalar, linhas chave/destino, adicionar, ordenar, remover e destino padrão obrigatório|Uma saída de controle por caso, igualdade tipada, rejeitar duplicatas após normalização. Uma comparação falsa segue outro caminho normalmente. Preservar SE/ENTÃO/SENÃO.|
|Tabela de correspondências|Nome, tipo de chave, linhas chave → literal ou referência estável, padrão e prévia|Mapa declarativo reutilizável por ID na configuração do usuário. Só para catálogos irregulares. Evitar tabela fiscal redundante quando há convenção de comandos.|
|Ação existente|Destino, modo, fonte dinâmica, política de conflito e mapeamento de slots se o modelo exigir|Separar aplicar modelo de atualizar vínculos. Validar tamanho e formato final de cada campo. Manter regras de foco, seleção e confirmação.|

### Hub determinístico e ausência segura

Usar índice em memória por **usuário + entidade + chave** no snapshot de library. Igualdade integral após mesma normalização de checkCommand (NFD, remoção de marcas, minúsculas, trim). Conservar zeros, hífens e demais sinais permitidos. Não misturar tipos, comandos vazios, resultados parciais ou emojis arquivados. Expor o critério na interface. O mesmo texto pode existir como rota e mensagem. Referência por ID não migra para outra mensagem do mesmo nome.

|Ocorrência|Resultado e comportamento|
|---|---|
|Uma|Validar origem, tipo e bindings contra texto exato, devolver conteúdo e vínculos intencionais.|
|Zero|Ausente, caminho próprio ou aviso. Não reutilizar valor antigo.|
|Muitas|Ambíguo. Interromper caminho dependente, mostrar candidatos autorizados para corrigir comando ou escolher ID na configuração.|
|ID removido ou arquivado|Referência indisponível. Bloquear ativação se conhecida, detectar também remoção posterior durante execução.|
|Falha ou sessão expirada|Preservar edição, indicar erro e permitir nova tentativa ou reautenticação. Não mascarar como zero resultados.|

**Falha obrigatória** descarta todas as escritas propostas, inclusive de blocos anteriores. A alteração humana permanece. A invalidação da geração anterior pertence à edição humana e independe do sucesso da consulta. Manter último par apenas para comparação, fora da projeção atual. Não copiar nem congelar orientação obsoleta. Oferecer corrigir, tentar novamente ou desvincular conscientemente. Ausência opcional conserva token com aviso discreto, resolve para string vazia, sem impedir tarefas independentes. Um novo plano nunca combina código novo e resolução antiga.

### Variáveis, editor e reatividade

|Escopo|Dados|Vida útil|
|---|---|---|
|Configuração do usuário|Nativas e definições personalizadas fixas, de campo, condicionais, por horário, compostas, transformadas, extraídas e mapas|IDs estáveis, dependências explícitas e revisão do Studio. Sem amostras reais persistidas.|
|Atendimento|Contexto de abertura, campos, vínculos, slots reativos publicados e origem do fluxo|Somente instância associada, até desvincular ou finalizar.|
|Execução|Temporárias, valores calculados, índice e diagnósticos|Descartados ao concluir ou cancelar.|
|Bloco|Portas de extração, transformação ou consulta|Apenas para consumidores alcançáveis e garantidos. Persistência só mediante publicação explícita.|

1. Manter o documento CodeMirror como fonte com tokens intencionais. Guardar separadamente spans, slotId, estado e valor estruturado. Inserir referências pelo seletor. Chaves digitadas, respostas externas e texto colado permanecem literais. Preservar decoração, tooltip, cursor e aviso vazio. Usar a mesma projeção para copiar e finalizar.
2. Modelo reutilizável declara espaços locais próprios. O bloco liga seus IDs a slots do fluxo sem exigir globais. Se o conteúdo retornado tiver vínculos, resolver somente spans cadastrados e válidos, com mapa de dependências, detecção de recursão e orçamento comum. Jamais analisar chaves do resultado novamente. Referências ausentes não podem virar instruções. Congelar a projeção completa ao finalizar.
3. Mapear deslocamentos pelo ChangeSet. Edição externa desloca spans, edição interna ou remoção desliga só o trecho tocado e preserva a intervenção. Para editar projeção oferecer materializar e desvincular. Guardar marca de desligamento para não recriar trecho apagado. Avisar se modelo ou configuração de origem mudou no retorno ao rascunho.
4. Índice inverso por campo e instância. Eventos manual, automação, recuperação, desfazer e hidratação com origem explícita. Confirmar uma vez após alteração real no blur, aguardando composição IME. Deduplicar por instância, campo e geração. Não disparar em cada tecla, ao focar sem mudança ou por escrita automática. Tratar clique imediato em copiar/finalizar enquanto há confirmação pendente. A reatividade simples das variáveis atuais continua local. Eventos de tempo não acionam consultas.
5. Uma consulta compartilhada por chave na execução. Reaproveitar a biblioteca já obtida pelo execute e indexar sob demanda. Não assumir que revision do Studio cobre toda alteração do catálogo. Descartar índice ao trocar biblioteca, usuário ou sessão e após mutação. Nova confirmação obtém snapshot fresco. Só introduzir endpoint direcionado se medição de volume justificar, sempre filtrado pelo usuário da sessão. Renderizar apenas dependentes, manter painéis pesados sob demanda. Medir tráfego, tempo e commits React por confirmação antes de adotar cache entre eventos.

### Validação, persistência e segurança

**Na edição e na ativação**. Validar formas, limites, campos, referências, grafo e tipos nos dois lados. Para cada entrada, calcular alcançabilidade e ordenação topológica. Na junção, intersectar portas garantidas dos predecessores e adicionar apenas as produzidas com sucesso naquela aresta. Uma porta presente em só um ramo exige guarda de disponibilidade ou padrão tipado. Rejeitar referência futura, de outro evento, inexistente, tipo incompatível, nó isolado, rota inválida, foco múltiplo, conflito de escrita e casos duplicados. Verificar também grafo de dependências entre variáveis, modelos, slots e leituras/escritas reativas, inclusive entre fluxos. Impedir realimentação. IDs e nomes únicos por escopo, nativas reservadas, sem sombreamento ambíguo. Revalidar ao mover, duplicar, excluir e publicar. Rascunho inválido não substitui versão ativa.

**Na execução**. Valor ainda não preenchido é dado pendente, não erro estrutural. Distinguir condição falsa, ausente, ignorado, ambiguidade, falha técnica e conflito de edição. Revalidar limites depois da resolução. Preservar tetos existentes de 60 fluxos, 50 nós por fluxo, 100 passos por fluxo, 100 variáveis, profundidade 10, 40 partes, 300 spans por editor e 100 mil caracteres por saída. Propor inicialmente até 20 casos por switch, 50 consultas distintas por evento e 300 mil caracteres agregados de resultados por evento, com interrupção controlada. Medir em cenários extremos. Usar varreduras literais limitadas, sem eval, JS, SQL, shell, regex ou destinos de rede configuráveis.

**Sem migration prevista para o primeiro recorte**. Node/Express, Prisma 5.22.0 e PostgreSQL existentes. Preservar PK/FK e revisão de AutomationStudio, índices atuais e filtro por proprietário. Configuration v2 guarda variáveis, mapas, bindings e fluxos draft/live com entradas, portas e slots. Attendance.automationMeta v2 guarda contexto v1, instância, revisão da definição, referências, geração confirmada, valores necessários, spans, estado de edição e snapshot. Não gravar catálogo, trace ou histórico integral. Respeitar S (500 mil caracteres no corpo validado, 1 milhão na configuração) e M (900 mil no metadado). Medir tamanho serializado antes da gravação. Não truncar. Nenhuma entidade ou índice novo para consultas sobre snapshot. Só reconsiderar normalização relacional se houver consulta entre usuários autorizados, edição independente ou volume comprovado que exija isso.

**Compatibilidade**. Adaptador de leitura v1, gravação v2 apenas ao usar recursos novos, sem conversão em massa. Atualizar parse, validação compartilhada, validMeta, binding, edição do catálogo, autosave, comparação da base e recuperação antes de habilitar escrita. Preservar registros sem metadados e snapshots v1. Versão desconhecida abre protegida sem regravar. Implantar leitores primeiro, habilitar autores depois. Para recuar, desligar criação e execução v2 mantendo leitor compatível. Binário v1 puro não entende esses dados. Prever backup validado antes de implantação futura.

**Fronteiras**. React e CodeMirror atuais, SVG próprio em vez de adicionar React Flow, Lucide e tokens do projeto. Zod já disponível no backend para envelopes discriminados, com validação semântica compartilhada e teste de paridade dos motores. Sem nova dependência, serviço ou processo. Manter HTTPS, cookies seguros, sessão, CSRF e autorização por recurso. Servidor deriva dono da sessão e valida referências, tamanho e estrutura mesmo com cliente adulterado. Valores retornados são dados, sem HTML executável, abertura automática de links ou requisições livres. Não registrar conteúdos de atendimento no log. Limpar prévias e caches ao encerrar sessão. Finalizado permanece imutável.
## 4 · Especificação visual das 11 pranchas

As pranchas são estáticas, navegáveis por número no HTML. Dados simulados. Os componentes descritos a seguir são propostas de interface, sem alteração de código.

|Tela|Composição e comportamento planejado|
|---|---|
|01 Construtor|Configurações → Automações e Hub, abas existentes. Lista com busca, criar, estado e menu. Catálogo por grupo. Canvas pontilhado com uma entrada selecionada por vez, indicação da outra entrada, zoom, desfazer/refazer, validar e testar. Inspetor à direita. Recolher cada painel independentemente.|
|02 Extrair|Prévia na amostra com trecho destacado. Somente mostrar segundo delimitador no modo entre, índice para ocorrência específica. Usar campo de texto para códigos.|
|03 Transformar|Escolher uma origem, operação, máscara ou argumentos condicionais. Comparar antes/depois sem aplicar alterações. Reordenar partes também por teclado.|
|04 Consultar|Separar mensagem, emoji, rota e link. Alternar entre ID com Picker e comando composto. Expor zero, múltiplos, excluído e falha com destino ou bloqueio explícito.|
|05 Resultados|Popover ancorado ao parâmetro. Agrupar por título e etapa, mostrar nome da porta, tipo e amostra. Filtrar tipos e predecessores. Marcar condicionais com motivo e exigir guarda. Renomear bloco conserva ID.|
|06 Valor dinâmico|Seletor de origem com seis opções. Literal mostra input, campo lista fontes, variável abre catálogo, resultado abre 05, Hub usa Picker e composição abre editor de partes. Tokens compactos com nome, valor em hover/foco, referência quebrada com ícone e reparo. Autocomplete por ação explícita. Enter insere, Esc restaura cursor, setas navegam, desfazer preserva seleção. Prévia usa somente amostra do simulador.|
|07 Variáveis|Filtros por escopo e tipo, lista de origens, uso, validade e prévia. Inspetor lateral para definição e dependências. Antes de excluir mostrar consumidores e oferecer remapear. Saídas temporárias ficam separadas do cadastro reutilizável.|
|08 Casos|Linhas de valor e destino com ação de remoção. Padrão fixo ao final. Rótulos nas saídas e reconexão visual de rotas órfãs. Tabela reutiliza linhas com valor de retorno no lugar de destino.|
|09 Simulador|Painel amplo com dados iniciais, variáveis, sequência de eventos, caminho e detalhe selecionável por bloco. Mostrar entradas, saídas, consulta, decisão verdadeira/falsa, ignorados, avisos, erros, antes/depois, confirmação, foco e intervalo. Marcar obsoleto ao editar. Mesma prepare com catálogo de teste, relógio fixo e zero gravações, clipboard, foco real ou chamadas externas.|
|10 Validador|Resumo por gravidade, mensagem acionável centraliza, seleciona e foca o nó. Inspetor indica parâmetro, causa e correção. Separar impedimentos estruturais de avisos de execução. Preservar rascunho.|
|11 Estados|LoadingIndicator compartilhado em consulta e skeleton na primeira carga. Manter dados úteis em recarga segura. Diferenciar catálogo vazio com ação criar, busca sem resultado com limpar filtros, operação ignorada e erro com tentar novamente. Não mostrar dados fictícios durante espera.|

**Padrões de composição**. Reusar Builder, Canvas, Picker, Template, Variables, Simulator e bindings. Acrescentar seletor de fonte, editor de partes, seletor de portas, inspetores declarativos, painel de execução e lista de problemas. Nó compacto com ícone, título, resumo e conectores. Gatilho Zap, condição Filter, ação Pencil, extração Scissors, transformação WandSparkles, variável Braces, consulta Search, casos GitBranch, fim CircleCheck. Ícones de subir, descer, duplicar e excluir junto ao selecionado com nome acessível. Menu contextual para ações adicionais. Não depender de arrastar. Em tela estreita usar painéis sobrepostos acessíveis por botão, canvas com pan interno e alternativa em lista, inspetor com cabeçalho e rodapé fixos e corpo rolável. Modal devolve foco ao acionador, Esc fecha a camada mais alta.

**Controles**. Revestir Input, Choice, Switch, Rows e Parts com tokens de superfície, borda, texto e foco do index.css. Campo editável em superfície plena, raio 8–12 px, altura 36–40 px, espaçamento 8/12/16, legenda persistente. Texto, número com incremento, área multilinha, data e hora segmentadas com popover, checkbox, rádio, interruptor, botões, multisseleção por chips e composição seguem as mesmas métricas. Manter semântica de formulário e rótulos. Substituir aparência nativa de todos os selects por combobox compartilhado com uma só busca quando necessária, lista arredondada com sombra leve, ícone contextual, check e destaque selecionado, rolagem interna, inversão acima/abaixo e largura limitada à janela. Texto longo quebra ou revela integral em foco. Setas, Home/End, Enter, Esc e Tab com foco previsível e aria-expanded, controls e activedescendant.

**Estados**. Normal com borda discreta, hover tonal, foco com anel contrastante, selecionado com ícone, desabilitado com opacidade reduzida e motivo, leitura com cadeado e texto selecionável, inválido com aria-invalid e descrição, carregando com aria-busy e anúncio curto. Sucesso verde, informação azul, atenção âmbar, erro vermelho e ignorado cinza, sempre com texto e símbolo. Sem alert nativo. Tooltips no foco e hover, menus com retorno de foco. Verificar contraste nos dois temas, redução de movimento, zoom 200%, leitor de tela e navegação sem mouse.

## 5 · Plano incremental e critérios de passagem

|Entrega independente|Depende de|Desenvolvimento|Teste e aceite|
|---|---|---|---|
|A · Contratos e regressão|Nada|Fixar fixtures v1, clock, biblioteca sintética e rastros esperados. Leitura dual e validação compartilhada.|Paridade servidor/cliente, amostras v1, campos literais e snapshots inalterados. Nenhuma escrita v2.|
|B · Núcleo de dados|A|Fontes, portas, dependências, mapas por execução, extrair, compor e definir variável.|Testar zeros, delimitadores repetidos, Unicode, ausente, ciclo, junção e referência futura. Nenhuma proposta aplicada após falha obrigatória.|
|C · Consulta exata|A+B|Normalizador compartilhado, índice por entidade, bindings e estados de retorno.|0/1/N, removido, arquivado, renomeado, outra conta, indisponível. Uma resolução por chave e evento. Busca manual intacta.|
|D · Eventos e slots|B+C|Atalho, confirmação, dependências, proteção de geração, edição de token, desfazer e cópia.|XXX → 528 → 539 com texto manual, troca rápida e resposta fora de ordem. Nenhuma consulta por tecla, duplicação ou valor vencido.|
|E · Persistência|A+D|Validação v2 e filas, snapshots, conflitos, recuperação e rollback de escrita.|Banco descartável e duas abas. POST perdido, PUT atrasado, sessão expirada, restauração offline, finalização e reabertura. Nenhuma edição nova perdida.|
|F · Construtor|A para design, B–D para integração|Telas 01–07, componentes de formulário e publicação protegida.|Montar caso de referência sem código, renomear nó e recuperar vínculos. Testar teclado, temas e responsividade em Chromium e Firefox.|
|G · Simulação e diagnóstico|B–F|Telas 09–11, inspeção detalhada, navegação para erro, estados compartilhados.|Plano simulado coincide com execução em fixture idêntica. Espiões confirmam zero efeitos. Repetir com ausência, conflito e falha.|
|H · Generalização|B+F+G|Completar transformações, switch e mapas reutilizáveis, tela 08.|Rota por prefixo de ticket e link por palavra, sem regra fiscal no motor. Rejeitar casos equivalentes e exigir padrão.|
|I · Homologação|E–H|Integrar suites, medir carga e revisar compatibilidade, documentação de uso e retorno seguro.|Windows e Ubuntu, Chromium e Firefox, dados fictícios, rede lenta e limites máximos. Comparar tempos, contagem de chamadas e renderizações com A. Sem regressão funcional ou exposição entre usuários.|

**Marco de decisão**. Validar primeiro A–G com uma única automação e duas entradas. H é útil para caminhos distintos e chaves irregulares, dispensável para localizar rejeicao-528. Somente após aprovação e homologação decidir implantação e versão. Nenhum passo do plano foi iniciado como alteração de produto.

## Apêndice · Reprodução isolada

Na raiz da cópia 3.6.1, executar `node --test frontend/tests/automation.test.js frontend/tests/graph361.test.js frontend/tests/hub361.test.js frontend/tests/draft.test.js frontend/tests/recovery361.test.js`. O trecho abaixo pode ser enviado à entrada padrão de `node --input-type=module`. Ele chama funções puras da implementação local.

```js
import {link,valuesFor,validate,validateVariables} from './frontend/src/automation/engine.js'
import {prepare,readMeta,withMeta,contextFor} from './frontend/src/automation/run.js'
const preset={id:'p',active:true,type:'both',description:'rejeição XXX em NF-e'}
const text='Olá {{cliente}}'
const vars=[{id:'d',name:'descricao',label:'Descrição',kind:'field',field:'descricao'},
{id:'t',name:'primeira',label:'Primeira',kind:'transform',ref:'d',op:'first'},
{id:'c',name:'comando',label:'Comando',kind:'compose',parts:[{kind:'text',text:'rejeicao-'},{kind:'variable',ref:'d'}]}]
validateVariables(vars)
const lib={vars,presets:[preset],hub:[{id:'h',text},{id:'z',command:'rejeicao-528',text:'Resposta A'}],bindings:{h:{text,spans:[link({id:'cliente',name:'cliente'},4)]}}}
const source=withMeta({clientName:'Ana',descricao:'',notes:'',tratativa:'',ticket:'',cnpj:''},contextFor('Teste','2026-12-21T03:00:00Z'))
const flow={id:'f',name:'Teste',type:'both',trigger:'shortcut',shortcut:'p',order:0,first:'m',nodes:[{id:'m',kind:'action',mode:'set',field:'tratativa',parts:[{kind:'hub',ref:'h'}],next:'s'},{id:'s',kind:'action',mode:'select',field:'descricao',target:'XXX',occurrence:'first',parts:[],next:'end'}]}
const p=prepare({source,type:'phone',flows:[flow],lib,preset})
console.log(p.focus,p.form.descricao.slice(p.focus.from,p.focus.to),p.resolved,readMeta(p.form).tratativa)
for(const code of ['528','539']){
 const form={...p.form,descricao:p.form.descricao.replace('XXX',code)}
 console.log(valuesFor(form,readMeta(form),vars))
}
for(const part of [{kind:'hub',ref:'rejeicao-528'},{kind:'output',ref:'m'}]){
 flow.nodes[0].parts=[part]
 console.log(part,validate(flow,lib))
}
```


## Complemento · Execução ampliada

A suíte completa de frontend passou com **50 testes, sem falhas ou pulos**, incluindo os 16 da seleção inicial. A primeira tentativa na cópia sem node_modules não carregou cinco arquivos. Na repetição, um resolvedor temporário de módulos do Node 22.22.2 apontou imports de React, Lucide e CodeMirror para a instalação vizinha em ../357/frontend/node_modules. Conferi as versões de React e React DOM 19.2.4, Lucide React 1.6.0, CodeMirror state 6.7.6, commands 6.11.2 e view 6.44.3 com o lockfile local. Nenhum teste foi alterado. O resultado é de testes Node, não de build limpo no Docker ou de integração no banco.

O segundo ensaio abaixo passou em **1.000 iterações determinísticas** com o motor real e validMeta do backend. Verifica deslocamento de vínculos, edição sobreposta, literal com chaves, valores vazios, zeros e rejeição de snapshot adulterado. É um teste de invariantes específico, sem fast-check e sem comprovar propriedades da arquitetura futura.

```js
import assert from 'node:assert/strict'
import {checkSpans,shiftSpans,resolve,link} from './frontend/src/automation/engine.js'
import {contextFor,snapshot,withMeta,readMeta} from './frontend/src/automation/run.js'
import valid from './backend/src/lib/attendanceMeta.js'
const token='{{cliente}}'
for(let j=0;j<1000;j++){
 const a='🙂'.repeat(j%31)+'x'.repeat(j%53), b=' '+token, v=['005','0','Ana','{{ticket}}',''][j%5]
 const old=a+token+b, pos=j%(a.length+1), insert='ç'.repeat(j%12)
 const txt=old.slice(0,pos)+insert+old.slice(pos), spans=shiftSpans([link({id:'cliente',name:'cliente'},a.length)],pos,pos,insert.length)
 checkSpans(txt,spans)
 const expected=txt.slice(0,a.length+insert.length)+v+b
 assert.equal(resolve(txt,spans,{cliente:v}),expected)
 assert.equal(shiftSpans(spans,spans[0].from+1,spans[0].from+2,1).length,0)
 const form=withMeta({tratativa:txt,notes:''},{...contextFor('Demo','2026-12-01T00:00:00Z'),tratativa:spans})
 const frozen=snapshot(form,{cliente:v})
 assert.equal(valid(form),true)
 assert.equal(valid(frozen,form,true),true)
 assert.equal(readMeta(frozen).snapshot.tratativa,expected)
 assert.equal(valid({...frozen,tratativa:txt+'!'},form,true),false)
}
console.log('1000 deterministic checks passed')
```
