# Homologação local da candidata 3.6.0

Base conferida em `4c096774c8387d77884ae89579b23be2e47c7492` na main e na tag v3.5.7. Alterações na worktree da branch `codex/automacoes-3.6.0`. A instalação ativa e o GitHub permaneceram na versão anterior.

## Resultado dos ensaios

A rodada completa teve **73 testes aprovados**, sendo 43 do frontend, 29 de API, integração e interface, e 1 de HTTPS. A contagem é de casos do executor, não de requisitos individuais. Após integrar a gravação conjunta de novo atalho e automação, rodei novamente lint, testes do frontend, build, Prisma, Studio, cadastro de atalhos, produtividade e HTTPS. As reexecuções não entram na soma.

| Área | Evidência e resultado |
| --- | --- |
| Compilação | ESLint e Vite aprovados. O construtor é carregado sob demanda. O Vite avisou sobre o pacote principal de aproximadamente 1,80 MB minificado, 531 kB gzip. |
| Distribuição | Imagens de QA de backend e frontend de produção construídas e verificadas como 3.6.0. Não foram associadas ao Compose ativo. |
| Banco | Prisma 5.22 validou o schema, gerou o cliente e aplicou as 28 migrations em PostgreSQL 16 descartável. Em outro ensaio, a imagem 3.5.7 aplicou as 27 anteriores. A nova imagem, com o papel de migração, aplicou somente a adicional. Preservou uma ligação finalizada e um ticket em andamento, ambos sintéticos e com campos novos nulos. |
| Permissões | O papel da aplicação conseguiu atualizar nome e inserir configuração. Sem DELETE na tabela nova nem CREATE no schema. O papel de backup tinha SELECT. |
| Fluxos | Contrato idêntico dos validadores, API com proprietário, ciclo recusado, último fluxo válido preservado, edição conjunta de atalho e fluxo inativo, rollback de fluxo inválido, ativação, simulação, execução por clique e Numpad emulado, seleção exata de XXX, digitação de 528, desfazer, regras de ausência, conflitos e limites. |
| Variáveis | Valor vazio, zero, falso, token literal e vinculado, edição parcial com Ctrl+Z, seleção parcial, composição, mudança de nome, faixa atravessando meia-noite, origem alterada/excluída e saída gravada na finalização. |
| Atendimento | Foco e Tab nos quatro campos, Hub nos editores, Escape e toque emulado no Chromium. Largura da página e dos indicadores medida ao alternar Ligações e Tickets e abrir a pesquisa. Nome salvo e pesquisável, histórico com e sem metadados, cópia, atalhos, autosave, recuperação, concorrência, exclusão, KPIs retroativos, animações e redução de movimento. |
| Segurança | Login e logout, cookies, CSRF, revogação seletiva inclusive da sessão atual, sessão recém-chegada fora da seleção anterior, foco e Escape no diagnóstico, rejeição de ID alheio, diagnóstico administrativo e relatório ausente, inválido ou antigo. A prova HTTPS em localhost na porta 5173 incluiu duas sessões, abas, clipboard do navegador e gravação. O erro do leitor de NF-e esperado no teste corresponde a XML inválido com resposta 422. |

## Evidências com dados fictícios

- [Construtor em desktop](evidencias-3.6.0/01-studio.png) e [simulação em notebook](evidencias-3.6.0/01-notebook.png).
- [Sessões, diagnósticos e eventos](evidencias-3.6.0/02-seguranca.png). O servidor simulado não tem relatório operacional nem acesso aos serviços reais da rede.
- [Modal com Hub aberto](evidencias-3.6.0/03-atendimento.png), [tema escuro](evidencias-3.6.0/03-escuro.png) e [largura de 390 px](evidencias-3.6.0/03-movel.png).

Testes de interface em Chromium e Firefox ESR no Linux. Capturas no Chromium. Houve ensaios a 1680 × 960, 1366 × 768 e 390 × 844, com zoom de canvas em 75% e 100% e resultados de pesquisa a 125%. Os campos seguem a ordem escrita, com CNPJ antes de Ticket. O nome é opcional e o evento identifica a conta.

## Limites da homologação

Os testes usaram dados sintéticos e bancos separados, sem rota de saída para os serviços reais. Consultas externas utilizaram respostas controladas. Não houve ensaio físico de teclado numérico, touchscreen, outros dispositivos da LAN, certificados instalados nos dispositivos, chamadas a provedores reais ou troca do serviço de produção. Não se aferiu manualmente cada combinação de todos os critérios AT, VA, AU e SI. O teste automatizado de toque cobre o Hub.

O simulador assume seleção integral dos campos. Na execução, os limites vêm dos inputs e do CodeMirror. O posicionamento dos nós é automático. A edição da ordem e das conexões é feita por controles, com pan no canvas. Os históricos antigos não permitem reconstruir o nome anterior de uma conta renomeada.

Antes de qualquer implantação, siga o [guia de atualização e retorno](ATUALIZAR-3.6.0.md), incluindo inventário, backup validado em banco separado, migration e aceite HTTPS no computador e na rede privada.
