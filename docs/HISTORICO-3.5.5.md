# Exposição histórica

A base auditada 03e6f76 (3.5.1) recebeu 7de30fe, 3d33988 e 53821b4 até a 3.5.4. O último commit inclui o modal estável. A candidata preserva os três. A identificação 3.5.2 do pedido original já se refere a uma release da animação de fechamento.

Gitleaks 8.24.3 com redação integral encontrou quatro ocorrências em 123 commits disponíveis. O commit 71481c26 é ancestral de todas as 41 referências examinadas, incluindo main, origin/main e tags até v3.5.4. Ancestralidade não significa presença na ponta de cada árvore. Para listar as referências exatas no clone use `git for-each-ref --contains=71481c26 --format="%(refname:short)"`. Não publique o diff antigo.

| Local | Tipo | Referência | Severidade | Ação |
|---|---|---|---|---|
| backend/deskhub_backup.json linha 1, depois backend/scripts/deskhub_backup.json linha 1 | Chave Google e exportação profissional | 71481c26, main 53821b4 | Crítica | Revogar agora, revisar uso, faturamento e acesso aos dados. Não reutilizar a chave. |
| QUICK_FIXES.md linhas 664–666 | Três padrões genéricos sem validade confirmada | 71481c26 | Alta por precaução | Substituir qualquer valor usado fora do exemplo |
| backend/scripts/create-admin.js, criação | Senha fixa e substituição de conta | main 53821b4 | Crítica | Trocar senha pelo perfil autenticado, revisar acessos e revogar sessões |

Os dois ZIPs rastreados em docs foram descompactados em fluxo e analisados sem detecção. A consulta das 13 releases não encontrou anexos adicionais. Os arquivos automáticos de código-fonte das tags continuam expondo o histórico. Não houve teste de credenciais. Não há garantia sobre clones externos, referências não obtidas ou falsos negativos.

## Tratamento posterior, somente com autorização

1. Revogar primeiro e registrar o incidente. Avaliar com o responsável pelos dados a exposição do conteúdo profissional, inclusive cópias em imagens e artefatos.
2. Após aprovação separada, congelar envios, criar espelho privado protegido e inventariar IDs de branches, tags e releases. Nunca usar o backup do PostgreSQL como cópia do Git.
3. Ensaiar git-filter-repo em clone descartável para remover os dois caminhos do JSON e substituir os valores identificados em scripts e documentação com regras mantidas fora do projeto. Examinar renomeações, ZIPs, diffs e resultados redigidos em todas as referências. Validar builds e checksums.
4. A reescrita altera hashes, invalida assinaturas, afeta PRs, clones e tags. Só após nova aprovação coordenar substituição das referências, suporte GitHub para caches e forks, reconstrução de imagens e novos clones. Em caso de falha, recuperar o espelho em ambiente privado antes de decidir qualquer republicação. Não mesclar clones antigos.

[Orientação do GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
