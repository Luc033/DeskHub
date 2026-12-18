# DeskHub 3.5.2

Ao fechar um atendimento, a janela encolhe suavemente até 65% do tamanho original em 620 ms. O fundo desaparece nos últimos 200 ms. Se o fechamento começar durante a abertura, a janela encolhe a partir do tamanho atual.

A animação vale para atendimentos novos, em andamento e finalizados. Ela acompanha o botão **× Fechar**, o clique fora da janela, **Copiar e fechar**, **Manter rascunho e sair** e a finalização pelo botão ou pelo teclado.

- Durante a saída, a janela bloqueia novos comandos.
- Se o salvamento ou a cópia falhar, a janela permanece aberta para resolver o problema.
- Com movimento reduzido ativado, o fechamento ocorre sem animação.

A atualização da 3.5.1 altera apenas a interface e os testes. Não exige migration nem novas dependências. Recarregue as abas abertas após atualizar o frontend.
