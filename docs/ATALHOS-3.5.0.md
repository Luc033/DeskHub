# Atalhos no atendimento

## Organizar descrições

Em **Configurações → Atendimentos → Atalhos de descrição**, clique em **Novo atalho**. Escolha nome, descrição de uma linha, disponibilidade, grupo e tecla. Cadastre apenas a parte que vem depois de “Auxílio referente”. O prefixo e o ticket são acrescentados pelo botão de cópia completa.

Cada conta começa sem atalhos. São dez posições por grupo, de 1 a 9 e depois 0. **Ativo** alterna a disponibilidade. Desativar mantém a reserva da combinação. Para liberar a posição, edite a combinação ou confirme a exclusão. Alterações afetam as próximas seleções e preservam o texto já salvo nos atendimentos. Reabra o modal para carregar mudanças feitas em outra aba.

## Usar no modal

| Teclas | Ação |
|---|---|
| Alt + D ou F2 | Foca o fim da descrição sem substituir o conteúdo |
| Alt + D → Num 0–9 | Aplica a descrição do grupo Numérico |
| Alt + D → Shift + Num 0–9 | Grupo Shift |
| Alt + D → Ctrl + Shift + Num 0–9 | Grupo Ctrl + Shift |
| Ctrl + Alt esquerdo + C | Copia toda a Tratativa Final em Markdown bruto |
| Ctrl + Alt esquerdo + V | Copia todas as Anotações Internas em Markdown bruto |
| Ctrl + Alt esquerdo + F | Copia o CNPJ com máscara |
| Ctrl + Alt esquerdo + G | Copia o ticket com uma hashtag e conserva zeros à esquerda |
| Ctrl + Shift + Enter | Finaliza, persiste e copia a Tratativa Final |
| Ctrl + K | Insere ou edita um hiperlink no editor em foco |
| Ctrl + B / Ctrl + I | Negrito / itálico |
| Ctrl + Z / Ctrl + Shift + Z | Desfaz / refaz no editor |

No modal ativo e editável, pressione Alt esquerdo + D e **solte Alt**. Complete a sequência em até 2 segundos a partir do comando inicial. O símbolo → separa etapas e + indica teclas simultâneas. Esc, digitação comum ou perda de foco cancelam a espera. Você pode começar a escrever imediatamente. Cada sequência executa no máximo um atalho. A captura usa `KeyboardEvent.code` de `Numpad0` a `Numpad9` e deixa os números da fileira superior livres.

Se Alt + D abrir a barra de endereço, volte ao modal e substitua a primeira etapa por **F2**, por exemplo **F2 → Shift + Num 3**. Manter Alt pressionado pode acionar códigos nativos do Windows. Se o sistema interceptar o teclado numérico ou alterar os modificadores com Num Lock, use o menu **Atalhos**.

## 7. Seletor de descrições

O botão **⚡ Atalhos** abre três colunas simultâneas. Cada coluna reserva dez posições na ordem 1–9, 0. Cada opção disponível mostra a tecla, o nome em destaque e a descrição. O título da opção oferece o texto integral quando ele não cabe na linha. A seleção sempre insere a descrição completa.

| Coluna | Grupo | Teclas |
|---|---|---|
| 1 | Numérico | Num 1–9, Num 0 |
| 2 | Shift + Numérico | Shift + Num 1–9, Shift + Num 0 |
| 3 | Ctrl + Shift + Numérico | Ctrl + Shift + Num 1–9, Ctrl + Shift + Num 0 |

### 7.1 Destaque e seleção

Shift e Ctrl + Shift destacam a coluna correspondente sem mudar a ordem ou a visibilidade das opções. Clique no título ou use ← → para escolher o grupo. Use ↑ ↓ e Enter ou clique diretamente em qualquer opção disponível. Escape fecha. A tecla física segue os modificadores pressionados, independentemente da seleção manual. **Desfazer** recupera o texto substituído até a próxima edição manual.

### 7.2 Identidade visual e responsividade

Numérico usa azul, Shift + Numérico usa turquesa e Ctrl + Shift + Numérico usa roxo. A coluna em foco tem borda e cabeçalho destacados. Posições livres, inativas ou exclusivas do outro tipo ficam desabilitadas, com indicação textual discreta. O seletor tem largura máxima de 1.000 px, limitada à janela. Até 780 px de largura, as colunas ficam empilhadas em ordem e compartilham a rolagem vertical. [Tela larga](qa-3.5.0/seletor-claro.png) · [Tela estreita](qa-3.5.0/seletor-movel-escuro.png)

## Finalização e edição de hiperlinks

O Enter simples nos campos não finaliza. A ativação explícita de **Finalizar** também funciona pelo teclado quando o botão está em foco. Dentro de um editor, Enter continua listas e confirma sugestões. No hiperlink, Enter nos campos salva uma entrada válida. Escape, X e Cancelar preservam o documento. **Testar link** abre uma URL HTTP ou HTTPS em outra aba. **Remover link** conserva o título.

Em finalizados, use os quatro comandos de cópia. Se a persistência falhar, confira o rascunho. Se apenas a cópia falhar após a finalização, use **Copiar e fechar** ou copie manualmente. Não crie outro atendimento para repetir a cópia.

## Roteiro físico de homologação

Utilize uma conta sintética e anote sistema operacional, navegador, layout físico e estado do Num Lock. Repita no Windows e Linux com teclado ABNT2 e teclado numérico real. Teste as 30 combinações com Num Lock ligado e desligado. Confira AltGr, acentos, composição, repetição, perda de foco, troca de janela e soltura de Alt fora da aba. Registre se a aplicação recebeu cada evento ou se o navegador ou o sistema o reteve. Experimente Ctrl + V comum, atalhos de cópia com e sem permissão, zoom 80%, 125%, 150% e 200%, os dois temas e as duas áreas de texto. Verifique o conteúdo colado em um editor externo. Submeta qualquer alternativa à aprovação.
