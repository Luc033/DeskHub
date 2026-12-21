# DeskHub 3.6.1 · Recuperação de atendimentos e barras de edição

## Diagnóstico

O armazenamento v2 usava uma única chave por conta. O método de abertura cancelava inclusive a criação e a leitura de outros cards quando encontrava qualquer rascunho. A recuperação verificava a existência da chave sem conferir o resultado do último envio. Uma resposta perdida depois do POST ou PUT podia manter uma indicação desnecessária.

A 3.6.0 também acrescentava nome e contexto de automação a um rascunho antigo antes de comparar o formulário com o conteúdo do navegador. Com a revisão intacta, a diferença provocada pela própria conversão bastava para disparar o aviso de outra aba. Esse caminho foi reproduzido com dados fictícios. A imagem sozinha não identifica se havia uma divergência adicional nos dados originais.

## Como usar

- Adie a recuperação e continue atendendo. O X da barra âmbar apenas oculta o aviso. Abra o sino e escolha Recuperar atendimentos para retornar à lista.
- Escolha pelo tipo, cliente, descrição e data. Descartar exige confirmação e afeta só aquela cópia do navegador. Um atendimento já finalizado não pode ser atualizado.
- Em caso de falha, confira o estado no rodapé. Se houver uma cópia local confirmada, use Manter rascunho e sair. Se os dados divergirem, compare os valores antes de escolher. A opção de usar a versão local abrange o formulário inteiro e volta ao autosave normal. Para preservar a versão remota sem abandonar o trabalho local, adie a decisão.
- O Hub mantém o SVG original. A barra usa menta na tratativa e âmbar nas notas, inclusive no modo escuro. O foco de teclado permanece visível e os controles podem quebrar linha em larguras menores.

## Persistência e limites

As entradas v3 são separadas por proprietário e UUID do rascunho, vinculadas ao ID do atendimento quando conhecido. O UUID de criação é reutilizado no POST. A base confirmada, o conteúdo em trânsito e a revisão local permitem comparar o retorno com o estado persistido. A API continua verificando a base sob bloqueio de linha. Uma edição concorrente da mesma cópia pode gerar uma cópia independente para revisão. O servidor não fornece a identidade física do dispositivo que editou o registro.

A leitura aceita v2 com proprietário. A gravação v3 precede a remoção da cópia antiga correspondente. Entradas sem dono não são adotadas. O navegador pode limitar espaço e o armazenamento local não acompanha o usuário entre navegadores, perfis, IPs ou dispositivos. Evite limpar dados do site enquanto houver trabalho pendente. Em falha de armazenamento, mantenha o modal aberto e guarde o texto antes de sair. A comparação e a escrita em localStorage não constituem uma transação entre abas. O controle do servidor continua necessário.

Não há migration, alteração de volume, autenticação, CSRF ou configuração TLS. A candidata está na worktree da 3.6.0. Antes da troca de imagens, encerre edições abertas e preserve a versão anterior. Ao retornar à 3.6.0, ela não reconhecerá chaves v3. Preserve essas entradas para recuperação pela versão nova.

## Validação em ambiente isolado

ESLint e build do Vite passaram. Persiste o aviso de tamanho do pacote principal. Passaram 47 testes do frontend e 10 casos de integração selecionados em rodadas locais, incluindo KPI, Studio, produtividade, inteligência, histórico e emojis. O autocomplete de emojis excedeu a espera em uma execução e passou na repetição sem mudança de limite.

- Chromium e Firefox ESR, com usuários fictícios e PostgreSQL descartável. A criação seguida de recarga após o autosave não apresentou recuperação. A recarga antes do envio preservou o nome e permitiu adiar, ocultar, usar o sino, criar outro registro, escolher uma cópia, editar outro card e consultar o finalizado.
- A edição remota foi simulada alterando o registro de teste durante a edição local. A interface mostrou a divergência e o dado remoto permaneceu intacto. Duas sessões de edição em armazenamento compartilhado foram simuladas em teste unitário. Houve testes de falha de rede, resposta atrasada, troca de sessão, usuário distinto, v2, perda da resposta do POST e preservação de metadados e vínculos.
- Medição em 1153 × 894 nos dois temas, com todos os controles de cada barra na mesma linha e botão Hub transparente, sem borda de botão. [Tema claro](evidencias-3.6.1/361-tools.png), [tema escuro](evidencias-3.6.1/361-tools-dark.png) e [barra de recuperação](evidencias-3.6.1/361-bar.png).
- Sem acesso a rascunhos pessoais, sem teste entre dois aparelhos físicos, sem publicação ou implantação operacional nesta etapa. Não foi executada a suíte completa do servidor.
