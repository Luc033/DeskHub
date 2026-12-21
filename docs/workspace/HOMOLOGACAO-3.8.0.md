# DeskHub 3.8.0 — Intelligent Workspace

## Notas para homologação local

Inclui as automações dinâmicas da candidata 3.7.0. Em Atendimentos, abra o primeiro registro. Use **+ Novo atendimento** para criar uma ligação ou ticket, abrir pendências de qualquer data ou pesquisar o histórico. O menu da seta mostra todas as abas. O clique direito permite fixar, desafixar e fechar grupos. Arraste dentro do mesmo grupo de fixação. O sinal de menos minimiza e o botão flutuante restaura o painel. As transições reutilizam a saída e a entrada do modal e respeitam a preferência de redução de movimento.

Quando a aba tem foco, setas, Home e End navegam, Delete fecha e Shift + F10 abre o menu. Os atalhos do formulário continuam independentes. A aba e o seletor usam o primeiro título disponível na ordem nome do cliente, razão social e Atendimento #N. O número diário segue os cards por tipo e data de abertura em São Paulo. Consulte a data no tooltip e o ID interno no rodapé. Antes da confirmação do servidor, a aba sem nome ou razão social mostra Nova ligação ou Novo ticket. O cadeado distingue o histórico. Fechar não exclui ou finaliza. Confira a indicação de salvamento antes de fechar o navegador.

## Integração

O App mantém Attendances montado entre módulos. useWorkspace controla seleção, ordem, presença e restauração. TabBar, Picker e Dock usam Lucide, LoadingIndicator e a pesquisa paginada com os mesmos filtros de autorização da Deep Search. O manifesto em sessionStorage contém IDs, ordem, fixação, seleção e minimização por usuário. A recuperação de rascunhos continua no armazenamento v3. Uma nova sessão de navegador pode exigir recuperação manual. Falhas ao consultar o servidor ou divergências não autorizam substituir a versão remota.

Cada AttendancePanel mantém sua fila attendanceSession, contexto de automação, revisão, campos e buscas. Os dois EditorView ativos são desmontados na troca e os estados do CodeMirror são reaproveitados com as extensões da nova montagem. A restauração de um registro sincronizado evita a gravação inicial. Ações de navegação automática foram adiadas para evitar abertura recursiva e mudança involuntária de foco. Não foram necessários novos pacotes, serviços ou migrations sobre a 3.7.0.

## Validação

Banco descartável, dados sintéticos. Build, TypeScript, lint e 57 testes de frontend. Casos de navegador em backend/tests/workspace380.test.js, dynamic370.test.js e studio360.test.js. Incluem criação, alternância, seleção, desfazer e refazer, menu e fixação, recuperação após recarga, navegação minimizada, falha de gravação, conflito, histórico, automação com resposta tardia e finalização individual. Os testes de regressão contemplam os dois temas e os navegadores Chromium e Firefox no Windows.

Média em milissegundos de cinco seleções com duas chamadas de requestAnimationFrame por amostra. Heap JS aproximado reportado pelo Chromium em MiB. A API não retornou memória no Firefox. Leituras pontuais em execuções distintas sob carga variável, sem representar a memória total do navegador ou uma comparação controlada.

| Abas | Chromium | Heap JS | Firefox | Editores montados |
| --- | ---: | ---: | ---: | ---: |
| 5 | 50,6 | 16,2 | 220,0 | 2 |
| 10 | 38,9 | 19,2 | 191,4 | 2 |
| 20 | 37,9 | 20,0 | 234,2 | 2 |

A rodada final também abriu um ticket de sete dias atrás, verificou o isolamento da busca e do detalhe entre usuários, simulou arrastar e soltar, restaurou 21 abas com dois rascunhos e confirmou que o total de registros permaneceu estável.

Pontos de homologação manual adicionais incluem arraste físico, reconexão após perda total da rede, consulta CNPJ real em segundo plano, contagem dos KPIs em datas anteriores, acesso a partir de outro dispositivo e latência do Firefox sem carga concorrente. A ordem e o estado do Workspace são locais à sessão de navegador.

## Operação

Conferir espaço, comparar o schema e migrations com a instalação em uso e validar um backup cifrado por restauração temporária sem rede. Construir as imagens com o Compose apontando para a cópia 380. Atualizar apenas backend e frontend com --no-deps --no-build --wait. Conferir identidade dos serviços preservados, saúde, bundle, autenticação e certificado em ambos os endereços. Para reverter, reaplicar apenas esses dois serviços a partir do arquivo live.env privado de Deploy361 com as imagens 3.6.1 preservadas. Não restaurar o banco sobre dados novos.

## Evidências

[Workspace](evidencias/workspace.png) · [Escuro](evidencias/escuro.png) · [Criação](evidencias/novo.png) · [Pendências](evidencias/pendentes.png) · [Menu](evidencias/menu.png) · [Minimizado](evidencias/minimizado.png) · [Muitas abas](evidencias/muitas-abas.png)
