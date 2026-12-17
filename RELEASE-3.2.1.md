# DeskHub 3.2.1 — validação corretiva

Base remota `6a228bd`. Os quatro commits locais anteriores foram mantidos. O trabalho adicional partiu de `da874eb` na branch `release/3.2.1`. Todos os bancos, usuários, sessões e registros usados nos testes foram sintéticos.

## Migrations e preservação de dados

O commit local informado `9260267` não consta do histórico remoto acessível, inclusive da branch extension em `d4f4e98`. O serviço de anexos não conseguiu gravar o ZIP no ambiente. O SQL fornecido diretamente na conversa produziu os mesmos 137 bytes identificados pelo SHA-256 confirmado pelo responsável pelo banco. O arquivo versionado e a entrada gravada pelo Prisma nos testes conferem com esse checksum.

- Migration recuperada em `backend/prisma/migrations/20260612120000_add_user_tratativa_preferences/migration.sql`.
- SHA-256 `d31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1`.
- UTF-8 sem BOM e quebras LF. Os outros 19 arquivos SQL não sofreram mudanças.
- Modelo User com os campos opcionais de texto defaultTratativaPhone e defaultTratativaTicket. Sem remoção de dados ou atribuição de valores a preferências existentes.
- `npm run db:check` apenas lê o arquivo, o catálogo do PostgreSQL e o histórico. `npm run db:deploy` interrompe a implantação em caso de conflito. O [README](README.md#atualização-e-testes) descreve o procedimento. O Prisma executado diretamente não passa por essa proteção.

| Cenário PostgreSQL | Resultado |
|---|---|
| Instalação vazia | 20 migrations aplicadas e diff de schema vazio |
| Histórico da tag v3.2.0 sem as duas colunas | Migration original aplicada, usuário preservado e ambos os campos nulos. Diff vazio |
| Duas colunas presentes e sem registro | REVIEW_BASELINE bloqueou a duplicação. Após conferência no banco sintético, o Prisma registrou a migration com migrate resolve --applied. Valores com emoji e quebra de linha foram preservados |
| Registro já aplicado | APPLIED, deploy sem pendências, status atualizado e diff vazio |
| Só uma coluna presente | SCHEMA_CONFLICT e implantação bloqueada |
| Checksum divergente, registro incompleto, tipo incompatível ou base sem histórico | Bloqueio conferido por testes unitários |

Não foi necessário editar a tabela de controle nem redefinir o banco. Nenhuma conexão ao banco do usuário.

## Regressão

Passaram o build, lint, 14 testes do frontend e 4 do backend. O backend inclui um cenário integrado e três testes da proteção de migrations. O ambiente usou Node 24, Prisma 5.22, PostgreSQL 19 isolado em localhost, Chromium e Firefox ESR.

| Etapa | Resultado e escopo |
|---|---|
| 01 | Histórico e semanas na virada do ano, bissexto, fuso, isolamento e atualizações concorrentes dos KPIs |
| 02 | Leitura, nova tentativa após indisponibilidade, limites, salvamento, recarga, metas distintas no Firefox e exibição da versão |
| 03 | Recuperação de ligação e ticket, nova autenticação, erro durante PUT, falha de rede, revisão divergente simulada entre abas, descarte e duas gravações HTTP concorrentes com respostas 200 e 409 |
| 04 | Máscara numérica e alfanumérica, colagem, seleção, cursor, exclusão junto a separadores, histórico e consulta simulada |
| 05 | Descrição com ticket e cópia real no Chromium. Bloqueio do clipboard conservou a finalização |
| 06 | Desfazer e refazer, seleção, exclusão, limpeza, modelos de ligação e ticket, independência dos dois históricos |
| 07 | Quatro menus e cinco gatilhos em ambos os editores. Inserção sobre seleção, início, meio, fim e após 60 linhas, com Undo e Redo |
| 08 | Marcadores, listas, imagens sem carregamento externo, edição e remoção de links, protocolos, cópia integral e parcial. O texto de referência com emoji, espaços e quebras foi comparado ao registro final após recuperação |
| 09 | Versão centralizada no manifesto do frontend, instalação e atualização do banco, validação do Compose e testes de contêineres descritos abaixo |

## Docker e limites

O frontend foi construído em Node 20 Alpine com o certificado da rede montado temporariamente no build. Vite respondeu HTTP 200 para AttendanceEditor.jsx com ambos os imports do CodeMirror em volume vazio e após reinício, sem reinstalação no segundo início. A configuração do Compose foi validada sem as credenciais de implantação.

O repositório de pacotes do Alpine retornou HTTP 403 na construção do backend. Um teste alternativo em Docker com Node 22 Debian Trixie, dependências locais, OpenSSL montado e PostgreSQL sintético via socket confirmou HTTP 200 em /health e /settings/kpi autenticado. A imagem Alpine completa do backend e o conjunto completo do Compose permanecem sem validação neste ambiente. O build do Vite avisa sobre tamanho de bundle e a base Browserslist está desatualizada.

Não foram usados serviços reais de IA, BrasilAPI, NF-e ou o sistema externo de destino. Não houve execução nativa no Windows ou macOS. Não há garantia de atomicidade entre abas para operações simultâneas de localStorage. Foram exercitados conflitos de revisão e concorrência real na API. A matriz descreve os cenários executados, sem afirmar cobertura de todos os dispositivos ou combinações de falha.

## Commits

- `9671499` — atualização das dependências do Vite no Docker.
- `29bfaf8` — regeneração do cliente Prisma e tratamento da indisponibilidade de metas.
- `ea9405e` — proteção de rascunhos contra alterações de outra aba.
- `da874eb` — regressão de clipboard, menus e representação de imagens.
- `8b799aa` — migration, modelo, LF, proteção de deploy e isolamento do contexto Docker do backend.
- `c5d5ee8` — concorrência, recuperação e texto bruto.
- `de5b2e9` — versão 3.2.1.

Nenhuma dependência direta nova. A tag v3.2.0 continua referenciando `47b910c`.

## Arquivos desta revisão sobre a main anterior

- `.gitattributes`
- `CHANGELOG.md`
- `README.md`
- `RELEASE-3.2.0.md`
- `backend/.dockerignore`
- `backend/package.json`
- `backend/prisma/migrations/20260612120000_add_user_tratativa_preferences/migration.sql`
- `backend/prisma/schema.prisma`
- `backend/scripts/check-tratativa.js`
- `backend/src/controllers/KpiSettingController.js`
- `backend/tests/editor.js`
- `backend/tests/kpi.test.js`
- `backend/tests/migration.test.js`
- `docker-compose.yml`
- `frontend/.dockerignore`
- `frontend/.gitattributes`
- `frontend/Dockerfile`
- `frontend/docker-dev.sh`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/KpiSettings.jsx`
- `frontend/src/lib/attendanceDraftStorage.js`
- `frontend/src/lib/attendanceSession.js`
- `frontend/tests/cnpj.test.js`
- `frontend/tests/draft.test.js`
- `RELEASE-3.2.1.md`
