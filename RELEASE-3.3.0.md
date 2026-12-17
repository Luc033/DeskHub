# DeskHub 3.3.0

Base funcional v3.2.1, commit fd7d3d7. A main cc2beb8 adicionou o roteiro. O documento em docs/ATUALIZACAO 3.3.0.md termina na palavra “Eliminar” no início da etapa 02. O restante seguiu o escopo geral e as cinco referências visuais na ordem indicada. As escolhas abaixo descrevem a implementação disponível.

| Entrega | Verificação |
|---|---|
| Metas de KPI | Quatro indicadores, esqueleto, falha e nova tentativa, decimal com vírgula, taxa inválida, 24h00, sair e cancelar, preservar entrada após PUT 503, recarregar e restaurar padrões retornados pela API |
| Exclusão | Cancelar, confirmar, usar número persistido e data de abertura. DELETE /attendances/batch rejeitou lote com outra conta sem apagar registros. Lote autorizado excluído em transação serializável |
| Recuperação | Metadados do rascunho, adiar, Escape, retomar após login, preservar texto e descartar. Verificação de revisão antes de retomar |
| Pesquisa histórica | Índice local em Web Worker. A consulta sem acentos recuperou seis registros históricos da conta e omitiu o de outra conta. Destaque com texto React, sem HTML injetado. Abrir e fechar preservou resultados |
| Filtros | Período, tipo, status, categorias, CNPJ, empresa, ticket, campos, expressões, modos e ordenação. Aplicação, cancelamento, lista vazia, tema escuro e largura de 390 px no modal |
| Componentes | Diálogos nativos, retorno de foco, ações assíncronas, cores locais e redução de movimento. Cabeçalho e rodapé globais preservados |

## Validação isolada

- Frontend com lint, build e 17 testes aprovados, incluindo três testes de pesquisa.
- Backend com quatro testes aprovados, incluindo o cenário integrado em PostgreSQL sintético local, Chromium e Firefox ESR. A verificação principal das cinco telas ocorreu no Chromium. Firefox cobriu a leitura de metas e os editores.
- Configuração do Compose verificada. Imagem do frontend em Node 20 Alpine com certificado de rede temporário durante o build. Respostas 200 do Vite para os módulos da pesquisa e build de produção com worker separado.
- Não houve alterações no schema, nas 20 migrations ou em dependências. A API de metas e os cálculos históricos foram mantidos.
- Para repetir os testes, consulte o README. UI_SHOTS pode apontar para uma pasta local existente para registrar capturas sintéticas.

## Limites e decisões

A busca é textual e local, sem IA externa. Usa a lista completa previamente retornada pela API da conta. A paginação é visual e a memória cresce com o número e o tamanho dos registros. O modo inteligente pontua a frase e as palavras encontradas. A opção de exclusão em lote fica oculta ao pesquisar e o endpoint limita o lote a 5.000 IDs. O fuso utilizado é America/Sao_Paulo.

O teste local de PostgreSQL usou o ambiente isolado da versão anterior. Não foi executada uma instalação completa do Compose no Windows, nem foram acessados dados de produção. O Vite mantém o aviso de bundle acima de 500 kB e a base Browserslist requer atualização futura. Não houve validação com leitor de tela físico.
