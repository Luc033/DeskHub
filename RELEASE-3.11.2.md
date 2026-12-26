# DeskHub 3.11.2 — Leitor individual de NF-e

## Novidades

- Cabeçalho persistente e seis áreas de consulta, com modos Essencial, Completo e Técnico.
- Inspetor fiscal com lista contínua de produtos, painéis redimensionáveis e rolagens independentes para produtos, grupos tributários e campos.
- Comparação tributária com perfis, colunas personalizáveis, filtros, agrupamentos e exportação CSV.
- Pesquisa global com navegação até o campo encontrado, conferências e explorador do XML original.

## Desempenho

O leitor prepara detalhes sob demanda e usa um Web Worker para pesquisar os campos. Se o navegador bloquear o Worker, a pesquisa é preparada localmente. O serviço Python evita uma conversão redundante da resposta individual.

Em 30 aberturas aquecidas de uma nota sintética de 500 itens por navegador e versão, a mediana caiu de 1.185 para 598 ms no Chromium e de 1.294 para 652 ms no Firefox em relação à prévia do redesign. O p95 otimizado foi de 1.727 ms e 1.537 ms, respectivamente. O acesso à aba Itens subiu de 17 para 23 ms e de 22 para 36 ms. Os resultados variam conforme o equipamento e a carga do servidor.

## Compatibilidade e atualização

- Preservados o analisador em lote, as regras de conferência fiscal e a importação de pacotes das versões 3.10.0, 3.11.0 e 3.11.1.
- Atualize o frontend, o backend e o serviço de NF-e em conjunto. Esta versão não introduz migrações de banco de dados. Mantenha os volumes e as configurações existentes.
- Para reverter, restaure as imagens da 3.11.1. Os pacotes gerados na 3.11.2 exigem uma versão compatível para importação.

## Validação

Testes com XMLs sintéticos em Chromium e Firefox, incluindo comparação de 18.029 campos e 27.052 nós e fragmentos com a prévia anterior. A leitura foi testada até 160.000 elementos em um exemplo de 3.017 itens. Documentos próximos aos limites de tamanho e estrutura ainda podem exigir alguns segundos de processamento.
