# DeskHub 3.8.1 — Estabilidade do Workspace e das automações

- Exclusão individual e em lote de atendimentos salvos, inclusive com aba aberta ou minimizada. O sistema continua protegendo rascunhos, gravações em andamento e alterações feitas desde a seleção.
- Em Segurança e infraestrutura, administradores podem suspender o motor para todas as contas até a reativação manual ou reinício do backend. A edição e o autosave permanecem disponíveis.
- Limitação de disparos sucessivos, verificação de compatibilidade e bloqueio de eventos duplicados. Após perda de resposta, o editor consulta o registro antes de repetir uma operação.
- Carregamento sob demanda de Configurações, Anotações, KPI e Leitor NF-e, mantendo Atendimentos no carregamento inicial.

Atualize frontend e backend juntos e recarregue as páginas abertas. Não há nova migration em relação à 3.8.0. [Medições, limites e reversão](https://github.com/Luc033/DeskHub/blob/v3.8.1/docs/workspace/HARDENING-381.md).
