# DeskHub 3.5.0 • Candidata para homologação

**Estado em 18/12/2026** — desenvolvimento local na branch `codex/deskhub-3.5.0`, sobre a [3.4.1](RELEASE-3.4.1.md). Sem publicação no GitHub. O banco de uso diário não recebeu a migração. A validação usou contas e dados sintéticos.

- [Como usar e testar fisicamente os atalhos](docs/ATALHOS-3.5.0.md)
- [Guia PowerShell, backup e migração](docs/ATUALIZAR-3.5.0.md)
- [Saída da regressão](docs/qa-3.5.0/regressao.txt) e [validação depois da mudança para três colunas](docs/qa-3.5.0/tres-colunas.txt)

## Evidências visuais

As imagens foram capturadas pelo Chromium. No exemplo há cinco opções utilizáveis, uma inativa e outra exclusiva para tickets. As posições restantes ficam livres. Em 390 px, role dentro do seletor para chegar aos outros dois grupos.

| Interface | Claro | Escuro |
|---|---|---|
| Configurações | [Abrir](docs/qa-3.5.0/configuracoes-claro.png) | [Abrir](docs/qa-3.5.0/configuracoes-escuro.png) |
| Novo atalho | [Abrir](docs/qa-3.5.0/cadastro-claro.png) | [Abrir](docs/qa-3.5.0/cadastro-escuro.png) |
| Seletor em 1440 × 960 | [Abrir](docs/qa-3.5.0/seletor-claro.png) | [Abrir](docs/qa-3.5.0/seletor-escuro.png) |
| Seletor em 390 × 844 | [Abrir](docs/qa-3.5.0/seletor-movel-claro.png) | [Abrir](docs/qa-3.5.0/seletor-movel-escuro.png) |
| Hiperlink em Anotações | [Abrir](docs/qa-3.5.0/hiperlink-claro.png) | [Abrir](docs/qa-3.5.0/hiperlink-escuro.png) |

## Execuções e limites

O teste de reprodução bloqueou a gravação e observou três envios implícitos na base, um em cada input. Com a correção, foram zero. A regressão da candidata anterior ao ajuste das colunas passou nos 34 testes de frontend e 15 testes de backend, incluindo as suítes de navegador. Após o ajuste, a nova execução passou nos 34 testes de frontend e nos dois cenários integrados de produtividade, um por navegador. Esses dois cenários substituem os anteriores de produtividade. Não somar as execuções como casos distintos.

Foram usados Docker Desktop no Windows, contêineres Linux, PostgreSQL 16 isolado sem rede externa, Prisma 5.22, Chromium e Firefox ESR 140.11. Os testes usam a compilação Vite e o servidor Express com rotas reais. Banco vazio, migração incremental e restauração foram exercitados separadamente. O ambiente de QA reutilizou dependências locais e instalou o Firefox somente no contêiner descartável. Não foram reconstruídas as imagens completas. Vite avisou sobre o tamanho de alguns pacotes e a idade da base Browserslist. O lint passou.

Para repetir, use a árvore Git com LF e dependências instaladas em cada pasta. Em ambiente isolado configure `DATABASE_URL` com host `127.0.0.1` e banco exclusivo `deskhub_test`, segredos de teste descartáveis, `CHROME_BIN`, `FIREFOX_BIN` e `DESKHUB_UI_TIMEOUT=20000`. Em `frontend`, execute `npm test`, `npm run lint` e `npm run build`. Em `backend`, execute `npx prisma validate`, `npx prisma generate`, `npx prisma migrate deploy`, `npx prisma migrate status` e `node --test --test-concurrency=1 tests/*.test.js`. Para capturas defina `SHOTS350` com uma pasta vazia existente. Confira também `docker compose config -q` na raiz. O limite de 20 s atende à navegação lenta no Docker. O padrão dos testes antigos permanece o mesmo. O Firefox ESR pode rejeitar o comando de orientação da tela. O auxiliar de teste só admite esse erro específico e confere a largura e a altura reais.

## Matriz de aceitação

As referências curtas de testes correspondem aos arquivos em `backend/tests` e `frontend/tests`. **UI** indica [productivity-ui.test.js](backend/tests/productivity-ui.test.js), **API** indica [description.test.js](backend/tests/description.test.js) e **teclas** indica [productivity.test.js](frontend/tests/productivity.test.js).

| Seção | Implementado | Testado e resultado | Evidência | Limitação ou pendência |
|---|---|---|---|---|
| 1–2 Base e preservação | Sim | Git confirmou `main` e `v3.4.1` no mesmo commit. SQL antigo sem diferenças | `git diff v3.4.1 HEAD -- backend/prisma/migrations` | Sem publicação e sem alterações no banco em uso |
| 3–3.1 Preferências pessoais | Sim | Cadastro e edição do estado no navegador, atualização e exclusão por API | UI, API, capturas | Confirmar cancelamento e exclusão por mouse na homologação |
| 3.2 Limite | Sim | 30 posições válidas, 31ª rejeitada, inativos reservam posição, concorrência com uma criação e um conflito | API, teclas | Sem ensaio de carga prolongada |
| 3.3 Interface | Sim | Contador, grupos, formulário e controles nos dois temas | Configurações e cadastro | Estado visual com as 30 posições ocupadas não capturado |
| 4 Persistência | Sim | Instalação limpa, 23 → 24, restauração, reinício do PostgreSQL e exclusão sem alterar histórico | Ensaio abaixo, API | Repetir com o volume e o backup autorizados |
| 5 Endpoints | Sim | GET, POST, PUT e DELETE, 401, 400, 404, 409 e recuperação de 503 simulada | API e UI | Reconexão testada. Novo login interativo não exercitado |
| 6 Botão | Sim | Acionamento no modal de edição e ausência em finalizados | UI e seletor | Conferir escalas do Windows |
| 7 Três colunas | Sim | 3 × 10 na ordem 1–9, 0. Cinco opções habilitadas e 25 bloqueadas no cenário | UI, capturas | Textos extensos usam reticências e título completo |
| 7.1 Modificadores | Sim | Shift, Ctrl + Shift, soltura, clique nas três colunas, setas, Enter e Escape. Geometria preservada no desktop | UI, teclas | Teclado físico pendente |
| 7.2 Temas e telas | Sim | Desktop alinhado e 390 px empilhado com rolagem vertical e sem transbordamento lateral no seletor | UI, capturas | Zoom físico pendente |
| 8 Inserção | Sim | Substituição, desfazer, edição posterior, categoria Fiscal protegida e cópia completa com ticket | UI | IA externa simulada |
| 9–11 Foco e aplicação direta | Sim | Grupos direto pelo código da tecla, D solto, tecla sem cadastro, cancelamento | UI, teclas | Eventos de Alt gerados no DOM |
| 12–12.1 Teclado físico | Código implementado | 30 códigos e combinações, tecla superior, AltGr, IME e limpeza de estado simulados | Teclas, keyboard.js | Windows, Linux, ABNT2 e Num Lock físicos ainda pendentes. Alt + D pode ser reservado |
| 13.1–13.2 Cópia dos editores | Sim | Conteúdo bruto comparado com a linha persistida e link com parênteses | UI, editor.js | Atalhos usam clipboard instrumentado |
| 13.3–13.5 CNPJ e ticket | Sim | CNPJ alfanumérico, máscara numérica, hashtag única, zeros, vazio e modo leitura | UI, teclas, cnpj.test.js, intelligence.test.js | Testar permissões do sistema |
| 14–14.1 Enter | Sim | Três envios antes e zero depois. Edição, listas, autocomplete e Enter em diálogos exercitados | intelligence.test.js, editor.js, UI | Conferir acessibilidade com tecnologia assistiva |
| 15 Finalização | Sim | 503 preservou rascunho. Duplo comando resultou em uma finalização. Falha de cópia preservou finalizado | UI e kpi.test.js | Serviço e clipboard com falhas induzidas |
| 16 Gerenciador | Sim | Diálogo impede finalização, cópia em leitura e comandos de editor preservados | UI, teclas, useAttendanceKeyboardShortcuts.js | Repetição física e Alt liberado fora da janela pendentes |
| 17–20 Hiperlink | Sim | Inserção, edição, botão desabilitado e protocolo inseguro recusado. Dois temas | Capturas, UI e editor.js | Movimento reduzido validado por inspeção |
| 21 Posição | Sim | Limites da janela conferidos após redimensionar para 640 × 620 | UI | Zoom do navegador e múltiplos monitores pendentes |
| 22 Inserir, editar, remover | Sim | Escape preservou seleção, Enter salvou, remoção conservou título e negrito, Undo, URL com parênteses e abertura sem opener | UI, intelligence.test.js, editor.js | Documento substituído protegido por identidade, sem teste de corrida específico |
| 23 Ambos os editores | Sim | Anotações brutas, prévia da tratativa e leitura de finalizados | UI, editor.js, kpi.test.js | Revalidar em conta real após autorização |
| 24 Organização | Sim | Componentes, hook, lógica pura, API e migração separados | Inventário Git | Sem novas dependências de execução |
| 25.1–25.5 Novos fluxos | Sim | API, teclado, edição e navegadores aprovados nos recortes acima | Dois relatórios anexos | Pendências físicas discriminadas por linha |
| 25.6 Regressão | Sim | Hub, catálogo, busca, numeração diária, KPIs, snapshots, editor, recuperação e clipboard aprovados | Regressão, search.test.js, emoji-ui.test.js, kpi.test.js | BrasilAPI real não consultada. Suíte completa anterior ao último ajuste visual |
| 26–27 Entrega | Sim | Reprodução, desenvolvimento, QA e documentação. Quatro blocos PowerShell passaram no parser | Guia, mapa, inventário e capturas | Guia completo não executado sobre instalação real |
| 28 Homologação | Preparada | Evidências disponíveis localmente | Esta matriz | Liberação depende da validação física e autorização |

## Ensaio da migração

Em PostgreSQL temporário, a sequência inicial veio da tag 3.4.1. Foi criado um usuário e um atendimento sintético. O `pg_dump -Fc` teve SHA-256 `d9cc89db041ebd66ddb326f1ba9584f64a49f5d5ba42806e70928d99b4aaf504`. A restauração em outro banco preservou a impressão da linha e a contagem do índice de busca. O Prisma aplicou exclusivamente `20261218000300_description_shortcuts`. O atalho persistiu após reiniciar o contêiner. Depois de excluí-lo, o resultado da consulta ao histórico permaneceu `c26f581dbef86ba7d56c25b4ce2e10af|1`. O dump de teste era descartável. Não substitui o backup preventivo da instalação.

## Commits e arquivos

- `c1dff18` — base publicada da 3.4.1.
- `a9ed74e` — código de homologação, migração e testes da 3.5.0.
- `docs(qa): documenta a homologação local do DeskHub 3.5.0` — matriz, orientações e evidências. Consulte `git log --oneline v3.4.1..codex/deskhub-3.5.0` para os hashes.

A [relação de arquivos](docs/qa-3.5.0/arquivos.txt) inclui código, testes, documentação e evidências. Confira o conjunto com `git diff --name-status v3.4.1 HEAD`.
