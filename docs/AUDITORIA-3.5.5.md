# Verificação de segurança da candidata 3.5.5

Referência original 03e6f76, base efetiva 53821b4 em main. A candidata preserva a animação reversa, os atalhos de cópia B e D e as dimensões estáveis do cadastro. Não houve teste no PostgreSQL de uso diário, tentativa de autenticação com material encontrado ou envio de dados a provedores de IA.

## Matriz de achados

As localizações são relativas à raiz ou a backend/src. A aprovação se refere à verificação indicada e não garante ausência de novas falhas.

| ID | Severidade | Arquivo | Evidência | Impacto | Correção | Teste | Resultado | Risco residual |
|---|---|---|---|---|---|---|---|---|
| A01 | Crítica | backend/scripts/deskhub_backup.json | Exportação e chave Google rastreadas | Exposição profissional e consumo indevido | Arquivo removido na candidata, exclusões em Git e Docker e cópia seletiva no backend | Gitleaks e revisão de caminhos | Pendente no histórico | Revogação e resposta do proprietário |
| A02 | Crítica | backend/scripts/create-admin.js | Senha fixa e upsert | Substituição da conta | Dados externos, hash com custo 12, transação serializável só para criação | Criação e segunda execução | Aprovado | Trocar manualmente senha antiga |
| A03 | Alta | config/security.js | Validação insuficiente | Inicialização insegura | Verificar conexão, tamanho, formato, origens e opções | Variáveis ausentes e inválidas | Aprovado | A qualidade da geração depende do operador |
| B01 | Alta | middlewares/auth.js e lib/sessions.js | JWT isolado e privilégios antigos | Sessões válidas após logout ou reset | Sessão persistente, HS256, emissor, audiência, tipo, expiração e papel consultado no banco | Login, logout, troca de senha, exclusão e rebaixamento | Aprovado | Uma requisição já autorizada pode terminar. Logout offline exige nova conexão ou expiração |
| B02 | Alta | routers/routes.js e controllers/SettingController.js | Registro aberto e configurações compartilhadas | Leitura ou alteração entre contas | Cadastro fechado, criação administrativa, lista de campos pessoais e rota global administrativa | Dois proprietários e respostas 403 | Aprovado | O legado exige proprietário explícito |
| B03 | Moderada | frontend/src/main.jsx | Bearer acessível a scripts | XSS pode ler a sessão | Origem exata, autorização só em /api/, sem redirects autenticados, revogação e CSP no Nginx | Login e recuperação de rascunho | Pendente para cookies | Migração HttpOnly depende de HTTPS, CSRF, extensão e sincronização entre abas |
| C01 | Alta | lib/aiKeys.js | Chaves em texto claro | Leitura a partir de cópia do banco | AES-256-GCM, nonce aleatório, finalidade por provedor, versão e autenticação | Chave errada, provedor incorreto, conversão repetida e remoção | Aprovado | Dumps antigos e chave externa exigem cofre |
| C02 | Alta | controllers/AiController.js | Envio externo sem controle suficiente | Consumo e exposição de descrições | Autorização explícita, limites por usuário e processo, timeout, deduplicação e filtragem | Provedores simulados, inclusive fallback | Aprovado | Texto livre pode conter dados pessoais. Não houve chamada paga |
| D01 | Alta | docker-compose.yml e docker-compose.prod.yml | Três portas publicadas e mounts herdados | Acesso pela LAN | Só frontend no loopback, !reset em produção, migrations explícitas | Configuração efetiva e rede de teste | Aprovado | A instalação em uso continua na versão anterior |
| D02 | Moderada | backend/Dockerfile e nfe-analyzer/Dockerfile | Node 20 e Chromium no runtime | Superfície desnecessária | Node 24, execução sem root, Puppeteer restrito a testes | Builds e startup | Aprovado | Reavaliar imagens a cada atualização |
| E01 | Alta | lib/safeUrl.js e frontend/src/lib/safeUrl.js | URL persistida sem lista de protocolos | Navegação insegura | HTTP e HTTPS, bloqueio de credenciais na URL, validação também na exibição | Rejeição em Links e QuickLinks | Aprovado | Destinos HTTPS ainda podem ser enganosos |
| E02 | Moderada | server.js e frontend/nginx.conf | Health atrás de autenticação e cabeçalhos só na API | Diagnóstico enganoso e exposição da página | Liveness e readiness distintos, sem cache sensível, proxy substitui endereço recebido | Proxy, status e CSP | Aprovado | Produção HTTPS com proxy adicional não ensaiada |
| F01 | Alta | scripts/backup-db.ps1 e scripts/restore-db.ps1 | Backup SQL e restauração sobre destino | Perda parcial | Dump customizado, catálogo, SHA, retenção opcional e restauração descartável | PostgreSQL 16 sintético | Aprovado | Armazenamento externo, ACL e ensaio periódico a cargo do proprietário |
| F02 | Alta | backend/scripts/clear-data.js e import-data.js | Limpeza ampla e destino fixo | Perda ou associação indevida | Ambos descontinuados | Ausência na candidata | Aprovado | Scripts históricos não devem ser usados |
| F03 | Moderada | nfe-analyzer/app/nfe_parser.py | Uploads e custos de descompressão | Consumo de memória e dados em erros | Limitar leituras e concorrência, não extrair caminhos, reduzir logs | XML e ZIP sintéticos | Aprovado | Sem teste de saturação ou validação fiscal com documentos profissionais |
| G01 | Moderada | utils/logger.js | Objetos de erro podiam incluir contexto privado | Vazamento em logs | Eventos estáticos e lista permitida de códigos e status, com limite de profundidade | Sanitização aninhada | Aprovado | Revisar logs dos proxies e do host separadamente |

## Escopo e limites

O serviço Python continua sendo o analisador. Não foi encontrado registro do antigo NfeController nas rotas e não se comprovou exploração remota desse código. Não se confirmou validade das três sequências genéricas históricas. Não se tentou utilizá-las. O histórico permanece descrito em [relatório separado](HISTORICO-3.5.5.md).

Os snapshots mantêm os dados necessários às abas e às consultas históricas. Não houve expurgo nem redução unilateral do acervo. Antes de definir retenção, revisar finalidade e acesso a contatos e quadro societário. A proteção de disco e a cópia offline também abrangem snapshots.

A conta de execução continua sendo a de inicialização do PostgreSQL. Risco moderado em caso de comprometimento da aplicação. Separar permissões exige mapear grants, sequências e ownership em ambiente representativo. Não houve alteração de proprietários. A rede padrão fecha as portas de banco e API. Os limites de consumo são locais ao processo e adequados a uma réplica. Não usar múltiplas réplicas sem revisar os contadores.

O interceptador de fetch continua necessário para os consumidores legados. O fluxo crítico de rascunhos mantém a comparação do JWT e o vínculo de proprietário. Uma migração completa de cliente, autenticação por cookie e cifragem dos rascunhos exigem outra rodada de compatibilidade. Os controles de HTML rico dependem dos esquemas do editor e da política do documento. Não foi feita transformação destrutiva de Markdown ou conteúdo armazenado.

Não foi ativado pipeline remoto durante a homologação. A verificação futura deve usar permissões de leitura, banco efêmero, segredos sintéticos, sem upload de dumps e sem segredos de produção em PRs. Ver [procedimento local](OPERACAO-3.5.5.md) e [preparação de automações](AUTOMACOES-3.5.5.md).

## Dependências e imagens

A revisão usou npm audit nos dois locks e nas instalações de produção, pip-audit nos requisitos, Gitleaks 8.24.3 e Trivy 0.69.3 com banco de 18/12/2026. Não houve atualização forçada de versão principal do Prisma. As correções compatíveis dos locks e o uso de Zod 4, suportado pelo SDK, deixaram as verificações npm sem alertas. O pip-audit não reportou vulnerabilidades conhecidas. O Trivy avisou que sua tabela de fim de suporte não reconhecia as versões Alpine 3.24 e 3.25. A varredura de pacotes funcionou, mas não certifica a duração do suporte das imagens. Verifique o [ciclo do Node](https://nodejs.org/en/about/previous-releases) e revalide as imagens ao reconstruir.

| Imagem | Achados iniciais críticos / altos | Mudança | ID de configuração da imagem verificada | Alertas finais do Trivy |
|---|---|---|---|---|
| Backend | 0 / 25 | Alpine atualizado e binário Node 24 sem npm, tar do npm ou Chromium em produção | a70e9c8027d5 | 0 |
| Frontend | 0 / 9 | Atualização dos pacotes da imagem Nginx | 1fa135126e02 | 0 |
| Analisador | 0 / 60 | Python 3.12 no Alpine, wheels e remoção de pip em execução | 6cb73d129a81 | 0 |
| PostgreSQL | 3 / 95 | Imagem oficial 16.16 fixada por digest, pacotes atualizados e su-exec nativo | 5f19736d00b6 | 0 |

Contagens por ocorrência detectada, não por vulnerabilidade única explorável. Na primeira revisão da imagem do banco, o executável ativo já apontava para su-exec, porém a varredura ainda identificava a antiga biblioteca Go na camada inferior. A remoção explícita em camada separada foi verificada sem regras de supressão. Os alertas da imagem anterior não provam exploração na instalação existente. O motor PostgreSQL, o entrypoint e o volume de dados foram preservados. A restauração requer a imagem revisada, construída localmente antes do ensaio.

## Resultado dos testes

| Verificação | Resultado observado |
|---|---|
| Frontend | Lint, build estático, 35 testes aprovados. O Vite indica um pacote acima de 500 kB. Divisão de código adiada por ser independente das correções de segurança. |
| Backend e navegador | Node 24.24.0, Prisma 5.22, Chromium e Firefox ESR em Docker sem rede externa. A rodada completa teve 20 aprovações em 21 testes. A navegação do Hub de Emojis excedeu o limite fixo de cinco segundos. Com DESKHUB_UI_TIMEOUT=20000 a repetição isolada desse teste passou, sem remoção de asserções. |
| Segurança | Registro fechado, token inválido, algoritmo, tipo, emissor, audiência, expiração, permissões atuais, logout, reset e troca de senha, exclusão de conta e tentativas de acesso entre contas. Cobertura sintética, sem auditoria ofensiva. |
| Atendimentos | Edição, finalização, salvamento, recuperação após expiração, numeração diária, busca, KPIs, metas, histórico, exclusão seletiva, cadastros, atalhos e clipboard. Testes de histórico e produtividade passaram nos dois navegadores. |
| IA e preferências | Teste de fallback sem rede, nonce e autenticação, conversão repetida, chave errada, remoção explícita e preservação do modelo individual. A criação administrativa recusou a segunda execução em banco temporário. |
| NF-e | Três testes na imagem de execução, abrangendo XML e ZIP sintéticos, documento inválido, entidade externa, limites de quantidade e descompressão. Health interno 200. |
| Banco e backup | Instalação limpa, atualização de cópia sintética com as 24 migrations da tag v3.5.1, catálogo e hash do dump, restauração em instância sem rede, preservação do atendimento e total final de 25 migrations. Apenas 20261218190000_auth_sessions é nova. Nenhum arquivo SQL histórico foi modificado. |
| Proxy e sessão | Composição de produção sem mounts de código nem portas de banco, API ou analisador. Frontend estático atrás de Nginx, CSP presente, login sem cache. Após reinício do backend, a sessão revogada recebeu 401 e a sessão ativa 200. Com conexão ao banco deliberadamente indisponível, /ping retornou 200 e /health retornou 503. |

Os testes no Windows usaram um PostgreSQL 16 separado em loopback e Chrome em perfil temporário. Os testes de Linux usaram Docker Desktop. Não houve instalação nativa em WSL2 nem ensaio completo de TLS em outro aparelho. A suíte de regressão não substitui a aprovação manual do proprietário. O uso de credenciais externas reais, teste de faturamento e alteração do ambiente de trabalho estão fora deste ensaio.

## Ações do proprietário

1. Revogar a chave Google, verificar consumo e substituir toda senha exposta ainda em uso. Alterar os demais segredos que possam ter sido reutilizados.
2. Verificar os arquivos sensíveis publicados, preservar evidências em local protegido e decidir sobre o tratamento de histórico, releases, caches e forks em procedimento separado.
3. Confirmar o usuário de destino das tratativas antigas, guardar a chave de criptografia separadamente e revisar a política de envio a provedores externos.
4. Antes da implantação, validar a cópia privada do banco, o volume certo e o acesso HTTPS. A homologação local não altera o ambiente operacional.

A [relação de arquivos](ARQUIVOS-3.5.5.md) contém a mudança por caminho. A candidata permanece local.
