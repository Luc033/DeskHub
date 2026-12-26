# Changelog

## [3.11.3] — Atendimentos

- Finalizar copia a tratativa da aba ativa no clique e retorna à listagem após a gravação. As demais abas ficam minimizadas.
- Se a cópia falhar, o atendimento concluído permanece disponível para uma nova tentativa com Copiar e fechar.

## [3.11.2] — Leitor individual de NF-e

- [Inspetor fiscal, comparação, agrupamentos e pesquisa em segundo plano](RELEASE-3.11.2.md).
- Otimização da abertura de documentos e da resposta do analisador individual.

## [3.11.1] — Motor de automações

- [Sobrescrita por etapa, referências do Hub e atualização automática por fluxo](RELEASE-3.11.1.md).

## [3.11.0] — Leitor e analisador fiscal

- [NF-e e NFC-e, análise em lote, exportações e modelos compartilhados](docs/3.11-final.md).

## [3.9.1] — Simulação e diagnóstico de automações

- [Simulador com comparação por campo e diagnóstico de atividade do motor](RELEASE-3.9.1.md).

## [3.9.0] — System & Console Experience

- [Sistema em quatro abas, cadastro em modal e Console inferior com acervo compartilhado e histórico individual](RELEASE-3.9.0.md).
- Seleção por livro e correção da confirmação e da prévia no simulador.
- Migration aditiva obrigatória. Nenhuma alteração de configuração HTTPS.

## [3.8.1] — Estabilidade

- [Exclusão de atendimentos, proteções do motor e carregamento sob demanda](RELEASE-3.8.1.md).

## [3.8.0] — Intelligent Workspace

- Abas de atendimentos, automações dinâmicas, bloco Aguardar e diagnóstico de execução.
- [Notas da versão](RELEASE-3.8.0.md)

## [3.6.1] — Candidata local

- Hub rápido com comandos persistentes e proteção contra novas duplicidades.
- Busca integrada e reconexão visual no construtor de automações.
- Ações junto aos campos, navegação por Tab e indicador de salvamento por revisão.
- Alertas de sessão, visibilidade de senhas, eventos paginados e diagnóstico operacional.
- [Refinamentos e evidências](docs/REFINAMENTOS-3.6.1.md).

- Atalhos de descrição em duas etapas com Alt + D ou F2, seguidos do teclado numérico em até 2 segundos.
- Rascunhos independentes, reconciliação por atendimento e recuperação pelo sino.
- Barras de edição com cores por editor e botão Hub sem moldura adicional.
- [Diagnóstico e homologação](docs/RASCUNHOS-3.6.1.md). Sem alteração de banco.

## [3.6.0] — Candidata local

- Fluxos declarativos, simulação e variáveis vinculadas em atendimentos.
- Nome do cliente, Hub por editor, revogação seletiva de sessões e diagnóstico administrativo.
- Uma migration aditiva sobre a 3.5.7. Consulte as [notas](RELEASE-3.6.0.md).

## [3.5.0] — 2026-12-18

- Até 30 atalhos pessoais para a descrição. O seletor apresenta os três grupos e identifica posições livres, inativas ou incompatíveis.
- Atalhos para preenchimento e cópia de campos. Finalização explícita pelo botão ou Ctrl + Shift + Enter, com proteção contra acionamentos simultâneos.
- Edição de hiperlinks em um painel ancorado, com validação da URL, contraste nos dois temas e retorno da seleção ao cancelar.
- Uma migração aditiva cria a tabela de atalhos. Consulte o [guia PowerShell](docs/ATUALIZAR-3.5.0.md).

## [3.4.1] — 2026-12-18

- Os cards mostram a numeração diária por usuário e tipo de atendimento, no horário de São Paulo. A Deep Search mantém essa numeração ao filtrar, ordenar e paginar.
- Os filtros avançados distinguem o número diário (`diario:`), o ID global (`interno:` ou `atendimento:`) e o ticket (`ticket:`). A atualização dispensa migrações.

## [3.4.0] — 2026-12-18

- Hub de Emojis com 20 padrões, 47 símbolos, atalhos, prévia e personalização por conta.
- Seletor único da Tratativa Final e autocomplete nos dois editores.
- Histórico visual por destino, arquivamento e reativação. A migration aditiva 20261218000200_emoji_catalog preserva as 22 anteriores.

## [3.3.4] — 2026-12-18

- Comandos Markdown, teclado, listas, links e catálogo de ícones nos dois editores. Finalizados mantêm o formulário somente leitura.
- Cópia formatada, identidade cadastral e consulta de snapshots históricos em seis abas.
- Integração autenticada com BrasilAPI, cache por proprietário e proteção compartilhada pelo PostgreSQL.
- Uma migration aditiva após as 21 anteriores. Consulte o [guia](docs/ATUALIZAR-3.3.4.md) e a [auditoria](RELEASE-3.3.4.md).

## [3.3.3] — 2026-12-17

- Restaurado o formulário completo nos atendimentos finalizados, com os dois editores em modo somente leitura e cópia do Markdown original.
- Testes de regressão cobrem a lista diária, a busca, a falha de cópia e a ausência de gravações automáticas durante a consulta.
- [Atualização e validação](RELEASE-3.3.3.md). A partir da 3.3.2, atualize apenas o frontend.

## [3.3.2] — 2026-12-17

- Corrigidos os intervalos de negrito e itálico que incluem imagens, hiperlinks, código e listas multilinha.
- Títulos com três hashtags e 20 entradas de ícones Lucide sólidos de 16 px, sem carregamento remoto.
- Controles independentes de prévia e Markdown bruto nos dois editores, com preservação de seleção, histórico e conteúdo.
- [Validação e atualização](RELEASE-3.3.2.md) a partir da 3.3.1 sem alterações no banco ou no serviço de busca.

## [3.3.1] — 2026-12-17

- Concluído o roteiro integral da 3.3.0 com busca autenticada no PostgreSQL, cinco campos padrão, operadores, filtros estruturados, paginação e visualização somente leitura.
- Exclusão coletiva exige EXCLUIR e valida o conjunto da data. Descarte de rascunho exige confirmação adicional. Ajustes de foco, metas, guardas de navegação e estados de erro.
- A migration aditiva 20261217000200_attendance_search cria extensões, projeção sincronizada e índices. Consulte [medições e ressalvas](RELEASE-3.3.0.md) e [atualização com backup](docs/ATUALIZAR-3.3.1.md).

## [3.3.0] — 2026-12-17

- Metas de KPI com quatro cartões, edição decimal brasileira, validação por campo, restauração confirmada e proteção de saída.
- Confirmação de exclusão com resumo real do registro. Exclusão diária em lote transacional, limitada à conta, data e tipo.
- Recuperação com dados do rascunho e opção de adiar.
- DeskHub Deep Search com resultados históricos, ordenação, trechos destacados e filtros avançados.
- Estilos compartilhados, tema escuro, animações com redução de movimento e testes de regressão.
- Nenhuma migration ou dependência adicional. Veja o [relatório técnico](RELEASE-3.3.0.md).

## [3.2.1] — 2026-12-17

- Recuperada a migration histórica das preferências de tratativa, com checksum original e LF. Modelo User sincronizado com as duas colunas opcionais.
- Adicionada verificação antes da implantação para detectar duplicidade, schema parcial e checksum divergente.
- Corrigida a reutilização de dependências antigas do frontend no Docker. O backend de desenvolvimento regenera o Prisma Client.
- A tela de metas identifica falhas de atualização e permite tentar novamente.
- Protegidos rascunhos contra revisões divergentes em outra aba. Ampliados testes de concorrência, CNPJ, editores, clipboard e finalização.

Veja o [relatório técnico](RELEASE-3.2.1.md) e as [instruções de atualização](README.md#atualização-e-testes).

## [3.2.0] — 2026-12-17

### Added

- Metas pessoais de KPI com restauração de padrões.
- Diálogo de recuperação de rascunhos por conta.
- Histórico de palavras, menus e comandos em ambos os editores.
- Formatação contextual da tratativa e edição de links HTTP e HTTPS.

### Fixed

- Semanas históricas na virada de ano, meses de seis semanas, taxas ponderadas e pausas.
- Edição intermediária do CNPJ e respostas desatualizadas de razão social.
- Persistência da revisão mais recente ao finalizar e proteção contra criações repetidas.
- Isolamento dos retornos de atualização no Hub, import no Linux e instalação das migrations de tratativas.

### Changed

- A descrição copiada inclui o ticket quando informado.
- O rodapé também mostra a versão em Configurações.
- A tratativa mantém os marcadores brutos no banco e na área de transferência.
