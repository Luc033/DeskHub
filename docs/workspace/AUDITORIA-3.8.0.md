# DeskHub 3.8.0 — Auditoria prévia do Workspace

Base examinada na candidata local 3.7.0, incluindo mudanças ainda sem commit. Desenho pendente de referência e aprovação. Estas são propostas para validação isolada.

- App.jsx desmonta Attendances na navegação. Hospedar o controlador sob o usuário autenticado fora da condição de rota. Desmontá-lo e invalidar respostas na troca de conta.
- Attendances.jsx concentra formulário, fila, temporizadores, CNPJ e classificação. Manter um contexto lógico por atendimento e uma única lista diária com KPIs. Atualizar a lista após confirmação, sem contabilizar seleção de aba.
- AttendanceController aceita draftId como id do POST e trata repetição por usuário e tipo. Deduplicar por recordId, conferir a resposta e manter a identidade da aba.
- O efeito de autosave chama record ao abrir. Separar criação, edição, reabertura limpa e recuperação. Exigir zero escritas na restauração limpa e confirmar apenas a revisão corrente de cada attendanceSession.
- Reutilizar rascunhos v3 por usuário e a resolução de conflitos. Persistir à parte somente referências, ordem, fixação, seleção e minimização. Reconciliar com o detalhe autorizado antes de editar. Manter a aba aberta se a cópia local falhar. Consolidar a renovação de presença.
- AttendanceEditor destrói a view na desmontagem. Reter EditorState, seleção e rolagem por campo em memória e religar callbacks na montagem. Validar undo, redo e marcações reativas.
- useAutomation.initialize dispara create ou load. Hidratar sem executar gatilhos. Substituir seletores globais por referências da sessão e conferir origem, revisão e autenticação nas respostas. Foco e atalhos exclusivos da aba visível.
- Histórico usa snapshot congelado e dispensa fila de escrita. Fechar não finaliza. Avaliar a busca paginada existente por status in_progress sem filtro diário. Nenhuma migration ou dependência nova identificada até aqui.

## Homologação prevista

Executar os 26 cenários da seção 31 em banco descartável. Medir memória e tempo de troca com 5, 10 e 20 abas. Verificar temas e foco em Chromium e Firefox. Antes da implantação, preservar imagens e configuração, gerar backup cifrado e validar restauração isolada. Manter Caddy, conferir TLS local e por IP e testar outro dispositivo. Em falha, retornar às imagens anteriores preservando volumes.
