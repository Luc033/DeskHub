# Integração futura com atalhos

O gerenciador keyboard.js resolve combinações e bloqueios. DescriptionShortcutPicker.jsx entrega a seleção a changeDescription em Attendances.jsx. Este é o ponto para calcular uma proposta a partir do estado atual e da revisão do rascunho, depois da validação do tipo de atendimento. Não disparar ações em renderizações, carregamento de histórico, recuperação ou autosave.

O servidor deve resolver o proprietário pela sessão e validar um esquema declarativo versionado. Só permitir ações enumeradas com campos e tamanhos explícitos. Texto de API, documentos e descrições são dados. Não aceitar JavaScript, eval, new Function, shell, SQL ou destinos de rede configuráveis.

Cada seleção manual recebe um identificador de evento. Rejeitar duplicatas, ciclos, revisões desatualizadas e atendimentos finalizados. Mostrar prévia e pedir confirmação para substituir conteúdo existente. Usar as transações dos editores em features/attendances/editor para preservar histórico, seleção e desfazer. Aplicar uma única alteração coerente ao rascunho do usuário, respeitando a sessão e o autosave atuais. Nunca finalizar, apagar, enviar dados ou acionar operações irreversíveis a partir de um preset. Nenhum executor ou tabela de automação foi criado.
