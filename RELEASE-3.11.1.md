# DeskHub 3.11.1 — Motor de automações

Versão em homologação sobre a [3.11.0](docs/3.11-final.md). A publicação e a atualização do ambiente dependem de aprovação.

## Atualizar variáveis automaticamente

Em **Configurações → Automações e Hub → Automações**, abra o fluxo e selecione o bloco **Início**. O controle fica em **Configuração do fluxo**. Escolha o comportamento, use **Testar** e confira a Tratativa final. Salve o fluxo e confirme qual versão está ativa antes de usá-lo.

- **Ligado** (padrão, inclusive para automações antigas). O texto vinculado acompanha as mudanças da variável.
- **Desligado**. Cada ocorrência guarda o valor que existia quando entrou no texto. Se ainda estiver pendente, recebe a primeira atribuição e conserva esse valor. Uma atribuição vazia também conta. Uma ocorrência posterior pode guardar outro valor.

Uma variável pode receber valores de várias etapas. Prevalece a última etapa executada. Para reutilizar o dado anterior, selecione a saída original da etapa que o produziu. Cada saída de uma mesma consulta precisa de um destino distinto. Dependências circulares são recusadas.

### Exemplo de conferência

A extração publica 539 em `{{codigo_rejeicao}}`. A transformação produz `rejeicao-539`. Em **Consultar Hub**, selecione a mensagem por comando exato. Publique o conteúdo `Ver {{codigo_rejeicao}}` em `{{resolucao_rejeicao}}` e o título `Duplicidade` em `{{codigo_rejeicao}}`.

A saída original de conteúdo é **Ver 539** em qualquer ordem. A resolução exibida acompanha o título e fica **Ver Duplicidade** com a opção ligada. Desligada, preserva **Ver 539**. O código corrente passa a ser **Duplicidade** nos dois casos.

## Atualização e reversão

1. Antes de uma implantação autorizada, registre as imagens, configuração e volumes em uso. Encerre as sessões temporárias de análise e confira rascunhos e atendimentos abertos.
2. Faça backup criptografado do PostgreSQL. Verifique hash, catálogo e restauração em banco isolado. Nenhuma migração nova acompanha esta correção.
3. Prepare os serviços da mesma revisão, preserve os volumes e a configuração de rede e HTTPS. Valide login, histórico, rascunhos, Hub, um fluxo antigo, uma nova consulta com duas saídas e a leitura de XML antes de liberar.
4. Para reverter, suspenda escritas e preserve os dados recentes. Definições com a nova opção, publicações vinculadas e pacotes 3.11.1 podem ser recusados pela versão anterior. Verifique esses dados em cópia antes de restaurar as imagens anteriores. Se houver incompatibilidade, mantenha a revisão compatível até reconciliar os dados. Nunca sobrescreva o banco ativo com o backup.

[Revisão técnica](docs/dynamic-automations/REVISAO-3.11.1.md) · [Homologação da integração](docs/dynamic-automations/INTEGRACAO-3.11.1.md)
