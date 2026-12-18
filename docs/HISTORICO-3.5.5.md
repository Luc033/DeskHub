# Exposição histórica e medidas de contenção

A auditoria identificou uma credencial do Google em uma exportação antiga, uma senha administrativa fixa em um script e padrões de segredo em documentação. A 3.5.5 remove a exportação da árvore atual e substitui o provisionamento inseguro de contas.

Antes da publicação, a credencial do Google foi substituída no histórico de 14 branches e 14 tags. Os 28 pacotes de código-fonte das tags foram verificados. As 13 releases anteriores mantiveram seus IDs e notas. Os hashes dos commits mudaram. Para evitar reintroduzir o histórico anterior, use um clone limpo e revise qualquer trabalho local antes de reaplicá-lo.

A limpeza foi específica para a chave. Outros dados da exportação podem continuar disponíveis em versões anteriores. Referências de pull requests fechados, caches, clones e cópias de terceiros podem reter os dados originais. A remoção residual no GitHub depende do suporte da plataforma.

Revogue a chave exposta no provedor e revise o consumo. Troque qualquer senha fixa que tenha sido utilizada. Não há confirmação de revogação nesta auditoria. Consulte a [política de segurança](../SECURITY.md) para comunicar incidentes em privado.
