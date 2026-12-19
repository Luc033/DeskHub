# Dependências, imagens e workflows

## Dependências de desenvolvimento do backend

| Pacote | Versão inicial no lock | Após ajuste | Gravidade |
|---|---|---|---|
| @puppeteer/browsers | 2.13.2 | 3.3.3 | high |
| basic-ftp | 5.3.1 | fora da árvore | high |
| chromium-bidi | 14.0.0 | 157.0.8090-0 | high |
| extract-zip | 2.0.1 | fora da árvore | high |
| get-uri | 6.0.5 | fora da árvore | high |
| minimatch | 10.2.6 | fora da árvore | moderate |
| nodemon | 3.1.14 | fora da árvore | moderate |
| pac-proxy-agent | 7.2.0 | fora da árvore | high |
| proxy-agent | 6.5.0 | fora da árvore | high |
| puppeteer | 24.43.1 | 26.3.0 | high |
| puppeteer-core | 24.43.1 | 26.3.0 | high |
| zod | 3.25.76, 4.6.7 | 4.6.7 | high |

Os dez alertas altos estavam na cadeia de navegação e download dos testes. Os dois moderados envolviam Nodemon e minimatch. Puppeteer 26.3.0 substituiu a versão 24, e node --watch substituiu Nodemon. Não há override forçado. A tabela lista versões presentes e não implica que todas fossem afetadas. Antes, produção do backend e ambos os perfis do frontend retornaram zero alertas npm. Depois, os quatro escopos tiveram zero. pip-audit não encontrou alertas nas versões diretas fixadas, com --no-deps. O workflow inclui resolução completa.

As imagens da candidata foram construídas separadamente. Trivy 0.69.3 com base local de 18/12/2026 não reportou vulnerabilidades nos pacotes das quatro imagens analisadas. O scanner alertou sobre a identificação do fim de suporte das versões Alpine. Refazer com base atualizada antes de distribuir. PostgreSQL continua fixado pelo digest anterior. Node, Nginx, Alpine e Python ainda usam tags móveis. Ao atualizar, comparar o digest do manifesto oficial e os pacotes, reconstruir e analisar antes de promover. Não há garantia de reprodutibilidade binária. Os limites de memória precisam de ensaio com lotes representativos. O banco conserva os recursos necessários ao entrypoint e ao volume.

## Política de verificação

.github/workflows/security.yml cobre PR, push em main e codex/**, segunda-feira e execução manual. Não faz deploy nem usa secrets de produção. As Actions usam SHA, permissões de leitura e checkout sem persistir credenciais. O scanner verifica a árvore e o intervalo novo para separar a dívida histórica de achados recentes. Não há exceções gerais. Bloquear alta ou crítica, novo segredo, falha de build ou teste. Revisar moderadas por exposição, versão disponível e compatibilidade antes do merge. Exceções precisam de justificativa, escopo pontual, responsável e prazo.

Dependabot está proposto em arquivo. A execução do Actions, permissões da organização, push protection, secret scanning, verificações obrigatórias e proteção contra force push precisam de revisão autorizada no GitHub. Não foram alteradas configurações remotas. Para conferência local opcional use gitleaks git --redact=100 --staged antes do commit. Verifique a sintaxe do binário local. Não publique logs completos. A sintaxe passou no actionlint. O workflow ainda precisa de execução no runner real.
