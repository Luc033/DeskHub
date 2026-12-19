# DeskHub 3.5.6 • Matriz de homologação

Base 7a26992, tag v3.5.5. Atualização local concluída com backup prévio, migration aplicada e conferência das contagens de usuários, atendimentos, KPIs e busca. A análise de conteúdo histórico produziu somente contagens e classificações. O backup preventivo foi conferido por catálogo e SHA-256. Os testes de recuperação desta rodada usaram exclusivamente dados sintéticos.

## Evidências e resultados

- Regressão em Node 24 com PostgreSQL 16 isolado, Chromium e Firefox ESR. Lint e build aprovados. 36/36 testes frontend na rodada final. 23 testes backend e navegador passaram na execução sequencial, com um caso TLS separado que passou com a CA efêmera. Os dois casos novos de HTTP abortado e LRU passaram nas repetições dos respectivos arquivos, com 2/2 em cada. Não somar rodadas como testes distintos.
- Os primeiros ensaios revelaram a origem HTTP antiga, uma referência a window no teste de expiração e sincronização pela antiga chave do navegador. Esses pontos foram corrigidos. O teste de Emojis também falhou sob execução simultânea na asserção do autocomplete. Passou na execução sequencial. Não se comprovou uma causa única. O aviso de bundle Vite maior que 500 kB permanece.
- O cenário HTTPS ampliado passou na porta 5173 com duas instâncias Chromium em ambiente Linux isolado, raiz temporária confiável, login, atributos de cookie, rejeição de logout sem CSRF, painel pessoal, sessão remota, logout entre abas, clipboard e autosave. CEP e XML no navegador usaram respostas externas simuladas. O endpoint oficial do ViaCEP respondeu 200 para 80010000 no ensaio separado. O analisador interno real rejeitou XML sintético inválido com 422 via proxy.
- Produção sintética com Compose sem portas de host. Login via Nginx, consultas de sessão, diagnóstico, atendimentos, configurações e catálogo de emojis retornaram 200. Criação 201, edição 200 e exclusão 204 com a conta operacional. Revogação geral sem confirmação recusada, com confirmação 204 e sessão revogada 401. A suíte geral usa a conta de preparação do banco descartável, não a conta restrita em todos os casos.
- PostgreSQL novo e upgrade sintético da 3.5.5. A conta operacional não pôde remover ou alterar tabelas, criar bancos, usuários, tabelas ou extensões, nem se promover. Dump por deskhub_backup, catálogo validado. Cópia cifrada com age 1.4.0 restaurada em PostgreSQL temporário. Identidade incorreta recusada, sem pasta de dump residual. A simulação de retenção preservou a única cópia válida.
- Quatro testes Python aprovados. O ensaio de oito entradas simulou pressão na barreira com XML inválido e atraso controlado. Máximo de dois trabalhos, seis recusas, recuperação posterior, 230 ms de parede, 14,87 ms de CPU, 46.568 KiB de pico RSS no processo. Não dimensiona lotes fiscais máximos. O teste de desconexão Node usa sockets reais e um controlador sintético.
- Scripts PowerShell analisados sintaticamente. setup-https testado com WhatIf. check-https verificou o serviço 3.5.5 já instalado no Windows, nos dois hosts. A primeira tentativa com reconstrução manual da cadeia não encontrou o intermediário. A versão corrigida verifica a cadeia apresentada no handshake, sem aceitar erros TLS. Não há teste de troca real de IP, renovação ao longo do tempo nessa rodada. O login em outro dispositivo da rede foi confirmado no Chrome e no Firefox do Ubuntu após a correção do envio de Origin.
- Consulte [dependências e CI](docs/DEPENDENCIAS-3.5.6.md), [operações](docs/OPERACAO-3.5.6.md), [privacidade e resposta ao incidente](docs/SEGURANCA-3.5.6.md) e [inventário](docs/ARQUIVOS-3.5.6.md).

## Seções 1 a 82

| Requisito | Implementação | Teste | Resultado | Evidência | Risco residual |
|---|---|---|---|---|---|
| 1–2 | Worktree separada e backup | HEAD, status e catálogo | Conferido | v3.5.5 e manifesto local | Homologar antes de instalar |
| 3–7 | Contrato CEP autenticado, validação e destino fixo | Cep válido, inválido e campos | Aprovado | cep.test.js e consulta de exemplo | Serviço externo |
| 8–12 | Cache, limites, erros, cancelamento e CSP preservada | LRU, deduplicação, redirecionamento, tela | Aprovado nos cenários testados | cep.test.js, tls.test.js | Limites por processo |
| 13–17 | Reserva Node e semáforo na thread Python | Dois abortos, erro, timeout simulado, recuperação | Aprovado | analysisLimit.test.js, test_capacity.py | Multipart e descompressão continuam custosos |
| 18–20 | Ferramentas atualizadas | npm completo e produção, pip, imagens | Sem achados nos escopos testados | Relatório de dependências | Atualizar a base antes da publicação |
| 21–26 | Administrador, migrador e app | instalação nova, upgrade e sete recusas | Aprovado no banco sintético | inventory.sql, roles.sql, grants.sql | Não aplicado ao ambiente real |
| 27–30 | Pipeline de leitura e CI descartável | Etapas locais | Parcial | security.yml | actionlint aprovado, sem execução GitHub |
| 31–34 | Cookie restrito, origem, cabeçalho e vínculo de sessão | HTTPS, 401, 403 e expiração | Aprovado | security.test.js e tls.test.js | XSS ativo ainda pode realizar ações na origem |
| 35–37 | Cliente central, recuperação e abas | Chrome, Firefox, logout, upload, edição e atalhos | Aprovado nos cenários testados | draft, kpi, productivity-ui, tls | Extensão real pendente |
| 38–41 | age, ACL, catálogo, hashes e recuperação | Identidade correta e incorreta | Aprovado com dump sintético | Manifesto privado e plano | Cofre externo e recuperação em desastre |
| 42 | Exclusões e revisão do repositório | Inventário, Git e arquivos | Parcial | Histórico e auditoria | Revogação externa não confirmada |
| 43–47 | Sem automações, SQL anterior preservado, guia Windows | Regressão e atualização sintética | Aprovado em laboratório | Uma migration nova | Não ensaiado em Windows limpo |
| 48–50 | Guias e instalação local | Conferência de entregáveis | Preparado | Notas e matriz | Homologação local concluída |
| 51–53 | Auditoria por padrões e minuta de suporte | Referências públicas e textos | Depende do proprietário | Inventário privado | Conteúdo histórico ainda acessível |
| 54–56 | Inventário de dados e política de revisão | Rascunho, sessões e perfil | Parcial | SEGURANCA-3.5.6.md | Texto local e retenção sem expurgo |
| 57–58 | Cliente único e fila de gravação | Reenvio, revisão e 401 | Aprovado | api.js, attendanceSession.js | Sem repetição automática de escritas |
| 59 | Conta exclusiva de leitura | pg_dump e restauração | Aprovado | age e PostgreSQL 16 | Rever se houver RLS |
| 60–62 | Isolamento, capacidades e logs | Compose e Trivy | Parcial | compose.prod e imagens | Tags móveis e limites sob carga |
| 63–67 | Perfil Caddy e diagnóstico | Simulação e TLS Windows em serviço instalado | Parcial | scripts e guia HTTPS | Android, iOS e outros dispositivos não disponíveis |
| 68–70 | Central e revogação | Painel pessoal e dois navegadores | Aprovado nos cenários testados | tls.test.js | Sem última atividade |
| 71–73 | Eventos, serviços e disco | API administrativa e script de disco | Parcial | securityEvents.js, check-storage.ps1 | Docker não informou uso do cache. Ações externas não monitoradas |
| 74–77 | Procedimento opcional, trava e plano de retenção | Backup restaurado e plano | Parcial | protected-backup.ps1 | Sem tarefa ativa ou notificação no painel |
| 78–79 | Pressão sintética, Actions e Dependabot | 8 solicitações e revisão de arquivos | Parcial | load_synthetic.py | Sem saturação real ou proteção remota alterada |
| 80–82 | Escopo preservado e relatório | Conferência local | Homologado localmente | Esta matriz | Pendências externas |

A única migration é 20261219000100_security_events. Não há automações, TOTP, aplicativo nativo, alteração do histórico público nem tarefa agendada ativa.
