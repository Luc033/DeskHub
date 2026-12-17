# DESKHUB — CORREÇÃO E EVOLUÇÃO DOS EDITORES DE ATENDIMENTOS

## 1. Objetivo

Realizar uma atualização corretiva e evolutiva nos editores Tratativa Final e Anotações Internas da página de atendimentos.

O objetivo é melhorar a fidelidade da prévia visual em relação ao sistema externo utilizado pelo responsável pelo projeto, corrigindo erros de interpretação de Markdown e implementando a renderização de títulos e imagens inline.

Repositório: https://github.com/Luc033/DeskHub

Commit analisado: `2ff9dab9d55a62309142f5fcac9187dedf27f734`.

Verifique o estado atual do repositório antes de iniciar. Preserve todas as melhorias da versão 3.3.0 ou 3.3.1.

Caso a versão 3.3.1 já tenha sido publicada, utilize a versão corretiva 3.3.2.

## 2. Restrições obrigatórias

- Preservar React, Tailwind CSS, Lucide React e CodeMirror 6.
- Não substituir os editores por contentEditable ou editores WYSIWYG tradicionais.
- Não modificar o formato dos dados armazenados.
- Não criar migrations, pois as melhorias são exclusivamente relacionadas ao frontend.
- Não alterar o conteúdo original para produzir a estilização.
- Não comprometer Undo/Redo, autosave, autenticação, recuperação de rascunhos, dropdowns, autocomplete, atalhos ou clipboard.
- Não acessar o banco de dados real.
- Não modificar funcionalidades da Deep Search.

## 3. Auditoria inicial

Analisar os seguintes arquivos:

- `frontend/src/Attendances.jsx`
- `frontend/src/features/attendances/editor/AttendanceEditor.jsx`
- `frontend/src/features/attendances/editor/formattingParser.js`
- `frontend/src/features/attendances/editor/formattingDecorations.js`
- `frontend/src/features/attendances/editor/EditorToolbar.jsx`
- `frontend/src/features/attendances/editor/editorCommands.js`
- `frontend/src/features/attendances/editor/LinkEditorPopover.jsx`
- `frontend/src/lib/attendanceClipboard.js`
- `frontend/src/index.css`
- `frontend/tests/formatting.test.js`
- `frontend/tests/reference.txt`

Confirmar os problemas descritos nas próximas etapas por meio de testes reproduzíveis antes de implementar as correções.

## 4. ETAPA 01 — Correção estrutural do interpretador

O interpretador atual possui restrições que impedem a composição de formatações e provocam associação incorreta entre delimitadores.

Investigar especialmente:

```javascript
body.includes('](')
```

E:

```javascript
kind !== 'italic' && body.includes('\n')
```

Reestruturar o interpretador para reconhecer corretamente elementos aninhados, intervalos de formatação e suas combinações.

Separar, quando necessário:

- Identificação dos delimitadores.
- Reconhecimento de links e imagens.
- Formação dos intervalos de negrito e itálico.
- Identificação de elementos de linha.
- Resolução de estilos simultâneos.
- Construção das decorações do CodeMirror.

Utilizar offsets UTF-16 compatíveis com o documento original do CodeMirror.

Evitar expressões regulares excessivamente genéricas, capazes de associar fechamentos a aberturas incorretas.

Preservar a interpretação das sintaxes previamente validadas, incluindo o conteúdo existente em `frontend/tests/reference.txt`.

Elementos incompletos, escapados ou ambíguos deverão permanecer editáveis e não poderão causar formatação indevida no restante do documento.

## 5. ETAPA 02 — Títulos com três hashtags

Implementar suporte à sintaxe:

```markdown
### Título do conteúdo
```

Referência: primeira imagem anexada, correspondente à apresentação no sistema externo.

Características visuais:

- Mesmo tamanho de fonte do texto normal: atualmente 14 px.
- Peso aproximado de 700.
- Cor igual à do texto normal.
- Alinhamento aproximadamente 4 px mais à esquerda do que as linhas comuns.
- Espaçamento superior adicional de aproximadamente 6 px.
- Espaçamento inferior adicional de aproximadamente 6 px.
- Sem quebra de linha adicional no documento.
- Sem alteração do conteúdo bruto.

Utilizar a estilização própria do DeskHub, não o tamanho padrão de um elemento HTML h3.

Implementar a decoração da linha completa com os mecanismos adequados do CodeMirror.

Considerar decorações fornecidas diretamente por StateField quando necessário para a medição correta do layout vertical.

Ocultar o marcador `### ` na visualização formatada.

Permitir visualizar e editar a sintaxe original ao acessar a região correspondente com o cursor.

Reconhecer títulos em início de linha, com conteúdo válido após as hashtags.

Não interpretar números de tickets, hashtags comuns, URLs ou conteúdo de código como títulos.

Caso existam outros níveis de título, não implementá-los automaticamente sem necessidade demonstrada.

## 6. ETAPA 03 — Negrito e itálico envolvendo imagens

Corrigir o seguinte caso:

```markdown
Acesse o Menu **Preferências (![preferencias](images/cog.png))> Notas fiscais> Natureza de operação** clique em **Incluir** .
```

Resultado obrigatório:

- Preferências: negrito.
- Imagem de preferências: renderizada inline.
- Notas fiscais: negrito.
- Natureza de operação: negrito.
- clique em: texto normal.
- Incluir: negrito.

O sinal `>` deverá permanecer como caractere textual.

Parênteses, sinais matemáticos, pontuação e imagens não deverão interromper indevidamente o intervalo de formatação.

Aplicar o mesmo princípio ao itálico.

Permitir que o interpretador reconheça uma imagem ou hiperlink como elemento interno de um intervalo de formatação, em vez de rejeitar todo o intervalo.

Não interpretar asteriscos existentes dentro de URLs ou trechos protegidos de código como delimitadores externos.

## 7. ETAPA 04 — Negrito multilinha

Implementar suporte ao seguinte exemplo:

```markdown
• **Produto
• NCM
• Grupo de Produtos**
```

O texto das três linhas deverá aparecer em negrito.

Também validar:

```markdown
- **Produto
- NCM
- Grupo de Produtos**
```

E:

```markdown
* **Produto
* NCM
* Grupo de Produtos**
```

Preservar os marcadores e a estrutura visual da lista.

Permitir negrito e itálico atravessando linhas consecutivas quando existir um delimitador válido de fechamento.

Não inserir asteriscos adicionais em cada linha.

Não modificar as quebras de linha originais.

Validar a interação entre formatações multilinha e seleção, cursor, quebra automática de linhas e histórico do editor.

Não ampliar indiscriminadamente um delimitador incompleto para parágrafos não relacionados.

A interpretação de blocos separados por linhas vazias deverá ser validada conforme os exemplos reais do sistema externo.

## 8. ETAPA 05 — Hiperlinks com formatação combinada

Implementar suporte obrigatório a:

```markdown
**[Hiperlink em negrito](https://example.com)**
```

```markdown
*[Hiperlink em itálico](https://example.com)*
```

O hiperlink deverá preservar:

- Cor.
- Sublinhado.
- Comportamento de interação.
- Edição do título e da URL.
- Validação de protocolos.
- Estilizações de negrito ou itálico externas.

As decorações deverão permitir estilos simultâneos.

Preservar o funcionamento do componente LinkEditorPopover.

Ao editar ou remover um link, respeitar as formatações externas existentes.

Não remover acidentalmente os delimitadores de negrito ou itálico que envolvem o hiperlink.

Manter o bloqueio de protocolos inseguros.

## 9. ETAPA 06 — Renderização de imagens e ícones inline

### 9.1. Objetivo

Substituir a representação textual genérica atualmente utilizada pelo interpretador por um mecanismo híbrido de resolução de imagens.

A preferência é apresentar o ícone original utilizado pelo sistema externo quando houver um asset conhecido e disponível.

### 9.2. Prioridade de resolução

1. Imagem original cadastrada e disponível localmente.
2. Ícone equivalente do Lucide React.
3. Ícone genérico Image do Lucide.

Não carregar automaticamente URLs arbitrárias informadas pelo usuário.

Não implementar proxy de imagens externas.

Não utilizar imagens externas desconhecidas como requisito para o funcionamento do editor.

### 9.3. Catálogo de imagens conhecidas

Criar um registro centralizado dos assets.

Utilizar os seguintes mapeamentos de referência:

| Nome | Caminho ou URL | Fallback Lucide |
|---|---|---|
| preferencias | images/cog.png | Settings |
| central | https://i.imgur.com/QrLDGGi.png | LayoutGrid |
| carrinho_multi | https://i.imgur.com/nMDpGVa.png | ShoppingCart |
| lixeiraC | https://i.imgur.com/ByqZL9P.png | Trash2 |
| 3_pontos_h | https://i.imgur.com/WQNuHi9.png | Ellipsis |
| 3_pontos_v | https://i.imgur.com/l4UXENt.png | EllipsisVertical |
| calendario | https://i.imgur.com/hBDNcCj.png | CalendarDays |
| central_de_ajuda | https://i.imgur.com/pzSZY86.png | CircleHelp |
| filtro | https://i.imgur.com/rFEAmVU.png | Filter |
| impressao | https://i.imgur.com/aunjIrz.png | Printer |
| lixeiraV | https://i.imgur.com/T645Hry.png | Trash2 |
| notificacoes | https://i.imgur.com/0n7oVZu.png | Bell |
| OBS | https://i.imgur.com/31vsBxp.png | TriangleAlert |
| AVISO | https://i.imgur.com/SB3UPqf.png | TriangleAlert |
| ATENÇÃO | https://i.imgur.com/r5k6yyb.png | TriangleAlert |
| DICA | https://i.imgur.com/V0FRmo0.png | Info |
| link-externo | https://i.imgur.com/nNLVZJT.png | ExternalLink |
| preferencias | https://i.imgur.com/Le8CcsI.png | Settings |
| central_de_extensoes | https://i.imgur.com/eFyEeE0.png | LayoutGrid |
| sair | images/sign-out.png | LogOut |

Conferir as URLs com a tabela original anexada, especialmente caracteres visualmente semelhantes.

Validar a disponibilidade dos ícones originais e as condições aplicáveis à sua reutilização.

Para os assets cujo uso seja autorizado, armazenar os respectivos arquivos localmente.

Validar o formato e o tamanho dos arquivos antes da inclusão.

Caso uma imagem não esteja disponível, utilizar o fallback correspondente, sem impedir a conclusão da funcionalidade.

### 9.4. Caminhos relativos

Reconhecer explicitamente caminhos conhecidos, como:

```markdown
![preferencias](images/cog.png)
```

Não tentar resolver esses caminhos indiscriminadamente em relação ao servidor DeskHub.

Utilizar somente o catálogo de caminhos conhecidos.

Investigar separadamente a sintaxe fornecida para o ícone de saída:

```markdown
[sair](images/sign-out.png))
```

Esse exemplo difere da sintaxe convencional de imagens e contém um parêntese adicional.

Caso seja implementado suporte específico, restringi-lo ao caminho conhecido e preservar todos os caracteres originais, inclusive o parêntese adicional.

Não transformar hiperlinks comuns em imagens.

### 9.5. Aparência

As imagens deverão ser renderizadas inline, utilizando widgets do CodeMirror.

Dimensões de referência:

- 16 × 16 px.
- Máximo de 18 × 18 px.
- Proporção original preservada.
- Alinhamento vertical compatível com o texto.
- Margem horizontal aproximada de 2 px.
- Sem aumento desnecessário da altura da linha.
- Sem forçar novas linhas.

Manter as cores dos ícones originais.

Nos equivalentes Lucide, reproduzir as cores semânticas do catálogo.

Garantir contraste nos temas claro e escuro.

### 9.6. Segurança

Não utilizar `dangerouslySetInnerHTML` para construir ícones.

Não interpretar HTML ou SVG arbitrário proveniente das tratativas.

Utilizar elementos DOM seguros, assets locais e componentes ou representações SVG confiáveis.

As imagens desconhecidas deverão utilizar fallback genérico.

Apresentar texto alternativo acessível e tooltip quando pertinente.

Não realizar requisições externas durante a digitação, recuperação ou visualização de atendimentos.

### 9.7. Edição

Ao acessar o intervalo da imagem com o cursor ou seleção apropriada, disponibilizar a sintaxe Markdown original para edição.

A decoração deverá respeitar o funcionamento do cursor, seleção, Backspace, Delete, copiar, recortar, colar, Undo e Redo.

Não transformar a imagem em um elemento permanentemente não editável.

Utilizar a API de decorações e widgets do CodeMirror, preservando os offsets do documento.

## 10. ETAPA 07 — Modos de visualização dos editores

Criar um controle discreto nas barras de ferramentas da Tratativa Final e Anotações Internas.

Modos:

- Prévia formatada.
- Markdown bruto.

Utilizar ícones Eye e CodeXml, ou equivalentes existentes na versão instalada do Lucide.

Comportamento padrão:

| Editor | Modo inicial |
|---|---|
| Tratativa Final | Prévia formatada |
| Anotações Internas | Markdown bruto |

Permitir alternância independente entre os dois editores.

A alternância deverá habilitar ou desabilitar as decorações sem recriar desnecessariamente a instância EditorView.

Avaliar o uso de Compartment ou outro mecanismo de configuração dinâmica do CodeMirror.

Preservar:

- Documento.
- Cursor.
- Seleção.
- Posição de rolagem.
- Histórico Undo/Redo.
- Foco.
- Estado de autosave.
- Atalhos.
- Autocomplete.

As preferências de visualização poderão ser mantidas por usuário no navegador, sem adicionar campos ao banco.

Não alterar o comportamento padrão das Anotações Internas, que deverão continuar inicialmente exibindo a sintaxe bruta.

## 11. ETAPA 08 — Integridade absoluta do conteúdo

O documento original do CodeMirror deverá permanecer como única fonte de verdade.

A formatação não poderá:

- Adicionar asteriscos.
- Remover hashtags.
- Substituir URLs.
- Converter imagens Markdown em HTML armazenado.
- Inserir ícones Unicode no documento.
- Acrescentar espaços.
- Alterar quebras de linha.
- Remover parênteses.
- Modificar acentos.
- Normalizar indevidamente caracteres.

As decorações deverão modificar exclusivamente a apresentação.

Ao finalizar um atendimento ou copiar uma tratativa, copiar o conteúdo bruto.

Exemplo:

```markdown
### Configuração

Acesse **Preferências (![preferencias](images/cog.png))> Notas fiscais** e clique em **Incluir**.
```

Independentemente da aparência renderizada, o clipboard deverá receber o texto acima, com todos os comandos preservados.

Validar tanto os botões de cópia quanto a seleção e cópia convencional pelo teclado.

Preservar o comportamento existente de salvamento e recuperação do documento.

Não utilizar `innerText` ou `innerHTML` da representação visual como fonte para copiar ou persistir a tratativa.

## 12. Arquitetura sugerida

```text
frontend/src/features/attendances/editor/
├── AttendanceEditor.jsx
├── EditorToolbar.jsx
├── LinkEditorPopover.jsx
├── editorCommands.js
├── formattingParser.js
├── formattingDecorations.js
├── formattingModes.js
└── images/
    ├── iconRegistry.js
    ├── resolveImage.js
    └── InlineImageWidget.js
```

```text
frontend/src/assets/attendance-icons/
```

Adaptar a organização conforme a arquitetura real do projeto.

Separar a interpretação sintática da renderização visual e da resolução de imagens.

Evitar incorporar toda a implementação diretamente em Attendances.jsx.

## 13. Testes obrigatórios

| Cenário | Resultado esperado |
|---|---|
| Título com ### | Peso e espaçamento específicos |
| Negrito simples | Funcionamento preservado |
| Itálico simples | Funcionamento preservado |
| Negrito contendo imagem | Todo o intervalo corretamente formatado |
| Itálico contendo imagem | Todo o intervalo corretamente formatado |
| Imagem entre parênteses | Sem interferência na formatação |
| Caminhos separados por > | Formatação preservada |
| Negrito seguido de texto normal | Sem inversão de estilos |
| Negrito em múltiplas linhas | Intervalo completo formatado |
| Negrito em listas | Todos os itens abrangidos |
| Hiperlink em negrito | Estilos simultâneos |
| Hiperlink em itálico | Estilos simultâneos |
| URL com parênteses | Interpretação correta |
| Código contendo asteriscos | Conteúdo literal |
| Delimitadores incompletos | Edição segura |
| Imagem cadastrada | Asset original ou fallback específico |
| Imagem desconhecida | Fallback genérico |
| Imagem indisponível | Sem quebra do editor |
| Protocolo inseguro | Bloqueado |
| CNPJ, acentos e emojis | Offsets preservados |
| Alternância de visualização | Sem alteração do documento |
| Undo/Redo após alternância | Histórico preservado |
| Ctrl+A e Ctrl+C | Markdown bruto preservado |
| Finalização do atendimento | Markdown bruto preservado |
| Recuperação do rascunho | Conteúdo integral preservado |
| Autocomplete e atalhos | Funcionamento preservado |
| Busca histórica | Conteúdo original pesquisável |
| Tema claro e escuro | Renderização adequada |

Executar testes reais em Chromium e Firefox.

Incluir testes de edição no meio dos delimitadores, seleção atravessando widgets e formatações multilinha.

Utilizar os exemplos fornecidos nas imagens anexadas como fixtures de regressão.

Reexecutar os testes existentes das versões anteriores.

Medir o desempenho durante a edição de tratativas extensas, evitando recriação excessiva de widgets ou processamento desnecessário a cada movimento do cursor.

## 14. Organização da implementação

Criar branches ou commits organizados nas seguintes etapas:

1. Diagnóstico e testes de reprodução.
2. Correção estrutural do interpretador.
3. Implementação de títulos.
4. Correção de formatações compostas e multilinha.
5. Catálogo e renderização de imagens.
6. Alternância dos modos de visualização.
7. Testes de regressão e integridade.
8. Documentação e versionamento.

Preservar commits e tags anteriores.

## 15. Entrega final

Apresentar:

- Causas confirmadas dos problemas.
- Correções implementadas.
- Arquitetura adotada.
- Relação de ícones originais incorporados.
- Relação de ícones representados por Lucide.
- Limitações na reprodução do sistema externo.
- Arquivos modificados.
- Testes executados.
- Resultados dos testes.
- Capturas comparativas antes e depois.
- Verificação da integridade do clipboard.
- Verificação do autosave e recuperação.
- Comandos seguros para atualização local.

Não declarar compatibilidade visual integral sem realizar as respectivas validações.

Concluir a implementação em ambiente isolado e apresentar os resultados antes da publicação definitiva.

A preservação integral do Markdown original constitui o principal critério de aceitação desta atualização.
