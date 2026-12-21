# DeskHub 3.6.0 · Automações e Hub

## Primeiro fluxo

Em **Configurações → Atendimentos → Atalhos de descrição**, crie um atalho com o texto `Rejeição XXX em NF-e`. Selecione a posição livre e o tipo de atendimento. **Automação opcional** abre o construtor com o novo atalho em rascunho. Volte a **Editar atalho** sem perder o desenho. **Salvar atalho e automação** grava ambos na mesma transação. Para um atalho já existente, **Salvar e abrir automação opcional** salva a edição antes de abrir o construtor. Para experimentar um exemplo sem ativá-lo, abra **Configurações → Automações e Hub → Automações** e escolha o modelo Rejeição XXX em NF-e. Confira a ligação com seu atalho no bloco Início.

1. Escolha o gatilho e o contexto no início. Para repetir a cada comando, deixe desmarcada a opção de uso único.
2. Selecione um bloco no canvas e uma ação no catálogo. O novo bloco entra depois do selecionado. Em condições, o caminho padrão é Sim. Há um botão separado para o ramo Não. Os seletores Próximo bloco, Sim e Não permitem reunir os ramos em uma etapa comum ou concluir o fluxo. Para reordenar use Subir e Descer e confira as conexões.
3. Para a digitação assistida, use **Selecionar texto**, campo **Descrição**, alvo `XXX`, primeira ocorrência. Se houver ações que preparam a resposta, coloque a seleção no fim. Escolha entre ignorar a ausência e interromper com aviso.
4. Abra **Validar fluxo** e corrija os problemas indicados. **Testar** usa dados fictícios, relógio local ajustável, abertura, seleção integral simulada e itens da sua biblioteca. A simulação não salva atendimentos nem altera o clipboard.
5. Salve e ative pelo interruptor na lista. Salvar uma edição válida de um fluxo ativo atualiza a definição em uso. Um rascunho incompleto mantém a última versão válida. Ciclos, operações proibidas, referências de terceiros ou limites excedidos são recusados inclusive em rascunhos.
6. Execute o preset no atendimento pelo seletor ou use **Alt + D → Num 0–9**. Solte o Alt esquerdo antes do número e conclua em até 2 segundos. O texto do atalho é preparado antes dos demais blocos. Ao digitar `528`, apenas o trecho selecionado muda. Resultado esperado no exemplo é `Rejeição 528 em NF-e`.

Para substituir automaticamente um código já conhecido, crie a variável fixa `codigo_rejeicao` com o valor desejado. Use a condição de variável preenchida. No ramo Sim, escolha **Localizar e substituir** com alvo `XXX` e inclua a variável como conteúdo. No ramo Não, selecione o placeholder ou mantenha o texto. Esse exemplo não altera o CNPJ, o ticket ou o nome.

### Outros gatilhos

- **Execução manual** fica no botão Automações, em atendimentos editáveis.
- **Novo atendimento** ocorre ao criar. Abrir um cartão, recuperar ou salvar não equivale a criar.
- **Campo confirmado** ocorre ao sair de um campo curto após edição. **Consulta cadastral concluída** usa o retorno da consulta do modal. Ambos preservam o foco.
- Quando houver mais de um fluxo aplicável ao evento, use ordens distintas. O menor número executa primeiro. Cada etapa enxerga a proposta das anteriores. Uma falha obrigatória cancela o conjunto. Substituições de texto manual pedem confirmação conjunta. Se editar durante a preparação, prevalece a edição mais recente.
- **Desfazer automação** reverte o conjunto imediatamente. Se houver edição posterior, o sistema recusa restaurar o estado antigo. A gravação segue a fila normal do atendimento. Confira avisos de rede e de conflito antes de sair.

## Variáveis e textos

O menu de chaves dos editores permite inserir uma variável, vincular um token inteiro selecionado ou convertê-lo em texto literal. Colar logs, exemplos e respostas de API preserva as chaves como texto. Ao alterar uma parte do token, ele perde o vínculo. Use a prévia ao passar o mouse, tocar ou focar. Se faltar um valor, a cópia usa texto vazio e preserva os espaços e a pontuação ao redor.

| Referência | Valor |
| --- | --- |
| `{{cliente}}` | Nome da pessoa atendida, opcional e independente da razão social |
| `{{cnpj}}` | CNPJ com máscara |
| `{{ticket}}` | Identificador com uma hashtag e zeros iniciais |
| `{{data}}`, `{{hora}}` | Abertura original, no fuso registrado pelo navegador |
| `{{usuario}}` | Nome registrado do atendente |

Em **Variáveis** crie texto fixo, campo, composição, valor condicional, transformação ou faixas de horário. Os nomes começam por letra minúscula e admitem letras minúsculas sem acentos, dígitos e sublinhado, até 48 caracteres. O exemplo opcional `saudacao` usa o relógio do navegador. Bom dia começa às 05h, boa tarde às 12h e boa noite às 18h. O fim de cada intervalo fica de fora e a última faixa cruza a meia-noite. Ajuste o valor padrão para lacunas. Renomear mantém o identificador dos vínculos. Antes de excluir, desfaça referências nas configurações indicadas. Os registros finalizados mantêm seus valores.

Em **Atendimentos**, expanda **Variáveis e prévia** no modelo de ligações ou de tickets. Selecione texto e escolha um token para vinculá-lo. O modelo sugerido é opcional. Mensagens e rotas também aceitam vínculos. Fluxos consultam itens do Hub por ID a cada execução. Alterar uma mensagem afeta usos futuros. Excluir a origem requer corrigir a ação. Links inserem a URL, rotas inserem as instruções e emojis inserem o valor do cadastro.

## Atalhos e cópia

Tab percorre nome, descrição, CNPJ e ticket. Shift + Tab volta. O Hub de cada editor mantém o cursor do destino. Escape fecha primeiro o menu. Os prefixos são `/` e `|` para mensagens, `:` para emojis, `<` para rotas e `&` para links. A inserção manual pelo menu mantém a cópia. O motor não usa a área de transferência.

- Alt + D foca a descrição. Se o navegador capturar a combinação, volte ao modal e use F2. A segunda etapa aceita Num 0–9, Shift + Num 0–9 ou Ctrl + Shift + Num 0–9. Esc, digitação ou perda de foco cancelam a sequência.
- Ctrl + Alt esquerdo + B ou D copia a descrição formatada. Prefira B se o sistema operacional interceptar D.
- Ctrl + Alt esquerdo + C, V, F e G copiam, respectivamente, tratativa, anotações, CNPJ e ticket.
- Ctrl + Shift + Enter finaliza e copia. Enter sozinho dentro de um campo não finaliza. A cópia de uma seleção resolve apenas vínculos inteiros. Uma fração do token permanece literal.
- Finalizados preservam o texto de origem, os valores utilizados e as saídas resolvidas. Registros sem metadados permanecem literais. Para registros antigos a data usa openedAt com fallback America/Sao_Paulo. A identidade histórica anterior à captura não pode ser reconstruída se o nome da conta mudou.

## Segurança e infraestrutura

Marque as sessões desejadas e confirme o lote. A caixa superior considera as sessões exibidas no momento da seleção. A sessão atual só é encerrada após a resposta do servidor. Dispositivo e sistema são estimativas. A última atividade é aproximada.

O diagnóstico administrativo apresenta verificações da API, banco e NF-e. O protocolo observado e o relatório dos certificados são informações diferentes. Um relatório ausente, inválido ou com mais de 26 horas não confirma saúde atual. O filtro de falhas considera os últimos 30 eventos. O ator identifica a conta. Acesse os detalhes para conferir o ID técnico.

## Contratos para manutenção

O cliente usa a sessão e o cliente HTTP existentes. GET e PUT em `/api/studio` leem uma visão consistente e gravam a configuração do proprietário com versão 1 e revisão otimista. A biblioteca separa rascunho e definição ativa. A posição do desenho é calculada pelas conexões. As regras compartilhadas em `frontend/src/automation/engine.js` e `backend/src/lib/engine.mjs` devem ficar idênticas. Os contextos de build Docker são separados e o teste de contrato compara as cópias. O executor é local e declarativo. A API não executa scripts de usuários.

Há limites de 60 fluxos, 50 nós e 100 passos por fluxo, 20 condições por grupo, 40 componentes por composição, 100 variáveis, 10 níveis de referência, 48 faixas e 300 vínculos por texto. A geração limita cada saída a 100 mil caracteres e o total de variáveis personalizadas a 300 mil. O nome do cliente aceita até 160 caracteres. A configuração enviada tem limite de 500 mil caracteres. Vínculos são intervalos UTF-16 versionados, com ID e token original. A tabela de sessões usa POST `/api/security/sessions/revoke` com lista explícita de até 200 IDs.
