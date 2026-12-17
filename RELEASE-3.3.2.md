# DeskHub 3.3.2 — Editores de atendimento

Versão local para revisão sobre v3.3.1 (5fc34de). Os exemplos foram extraídos do roteiro de 529 linhas. A comparação visual usa o DeskHub anterior e a versão proposta com dados sintéticos. As capturas do editor externo não estavam disponíveis para aferição pixel a pixel.

## Comparação

| 3.3.1 | 3.3.2 |
|---|---|
| [Antes](docs/screenshots/3.3.2/before.png) | [Depois](docs/screenshots/3.3.2/after.png) |
| As hashtags apareciam e o trecho “clique em” ficava em negrito indevidamente. | A prévia destaca Preferências, Notas fiscais, Natureza de operação e Incluir. O trecho entre as duas ênfases fica normal. |
| O indicador textual de imagem ocupava espaço. Os asteriscos ficavam visíveis em links e listas. | Ícones de 16 px, links sublinhados com ênfase e três linhas de produtos em negrito. |

[Prévia no Firefox escuro](docs/screenshots/3.3.2/firefox-dark.png) · [Catálogo claro](docs/screenshots/3.3.2/icons-light.png) · [Catálogo escuro](docs/screenshots/3.3.2/icons-dark.png)

## Implementação

Os quatro testes de reprodução falharam na base. O código procurava o delimitador seguinte sem separar previamente trechos protegidos. Rejeitava `](` e a quebra de linha dentro do negrito. Ao perder a abertura, o fechamento podia passar a abrir ênfase no trecho seguinte. O interpretador também desconhecia títulos.

- `formattingParser.js` percorre intervalos UTF-16. Código, links, destinos com parênteses e imagens são reconhecidos antes da ênfase. Linhas vazias e novos títulos interrompem aberturas pendentes. Aberturas ambíguas com três asteriscos continuam literais. O caso legado `[sair](images/sign-out.png))` é reconhecido somente nessa forma, deixando o último parêntese visível. O parser cobre o subconjunto do roteiro, sem implementar todo o CommonMark.
- `formattingDecorations.js` calcula os tokens em um StateField na entrada em prévia e quando o documento muda. A linha de título recebe decoração direta, peso 700, 14 px, 4 px de recuo a menos e 6 px acima e abaixo. As demais decorações usam a região visível e a seleção. O cursor revela a sintaxe e o popover modifica somente o intervalo do link. A validação de protocolos HTTP e HTTPS foi mantida.
- `AttendanceEditor.jsx` e `EditorToolbar.jsx` usam Compartment e scrollSnapshot. Cada abertura começa com Tratativa Final formatada e Anotações Internas bruta. A preferência é temporária. O comando de visualização não cria uma edição nem substitui o EditorView. O texto persistido e copiado provém do documento. O visualizador de registros já finalizados permanece em modo de leitura.
- `images/iconRegistry.js` registra 20 chaves literais. `InlineImageWidget.js` reutiliza widgets equivalentes e oferece nome acessível e tooltip. `SolidIcon.jsx` preenche a geometria Lucide com currentColor e usa máscaras locais nos detalhes internos. Os símbolos ocupam 16 × 16 px com 2 px de margem por lado. Nenhum PNG original foi incorporado. A escolha exclusiva de Lucide segue a orientação final do responsável. Os nomes e endereços permanecem no Markdown, sem downloads. As cores semânticas foram escolhidas por função e contraste.

| Entrada | Lucide | Cor |
|---|---|---|
| preferencias (duas chaves) | Settings | Texto |
| central, central_de_extensoes | LayoutGrid | Texto |
| carrinho_multi | ShoppingCart | Texto |
| lixeiraC, lixeiraV | Trash2 | Texto, vermelho |
| 3_pontos_h, 3_pontos_v | Ellipsis, EllipsisVertical | Texto |
| calendario, central_de_ajuda | CalendarDays, CircleHelp | Azul |
| filtro, impressao, notificacoes | Filter, Printer, Bell | Texto |
| OBS, AVISO, ATENÇÃO | TriangleAlert | Âmbar, âmbar, vermelho |
| DICA, link-externo | Info, ExternalLink | Azul |
| sair | LogOut | Vermelho |
| Desconhecida | Image | Texto |

## Validação

Frontend com ESLint, build Vite e 23 testes. Integração com PostgreSQL 16 Alpine isolado, Chromium e Firefox ESR. As cinco verificações de nível superior do backend incluem o fluxo autenticado, editores, regressão de migrations e busca. Os testes de navegador em `backend/tests/editor.js` e `backend/tests/kpi.test.js` usam `frontend/tests/editor-preview.txt` e a referência anterior. O diretório opcional EDITOR_SHOTS recebe as capturas. O banco de teste exige host 127.0.0.1 e nome deskhub_test. Nunca aponte a suíte para uma instalação real.

- Os dois navegadores verificaram estilos computados, alternância, foco, edição no marcador, undo/redo, conteúdo do evento de cópia e edição e remoção de links. Chromium conferiu a área de transferência do sistema, seleção parcial, recorte, colagem, botão de cópia, finalização, recuperação após reautenticação, autosave, concorrência, atalhos, sugestões e pesquisa pelo texto persistido.
- No Chromium, as 20 entradas e a genérica foram medidas sem aumento da altura das linhas. Os testes monitoraram os endereços das imagens da amostra. O código de produção não cria imagens remotas. A verificação de rolagem compara a posição antes e depois da ida e volta com tolerância de 100 px, pois a quebra visual muda entre modos.
- Na rodada final com ícones sólidos e 57.600 unidades UTF-16, 15 inserções via Puppeteer tiveram mediana de 23 ms e máximo de 27 ms. O intervalo inclui automação, sem isolar pintura. Não representa garantia para documentos maiores. Cada alteração de texto ainda reanalisa o documento. Movimentos de cursor reutilizam o resultado.
- O build avisou sobre chunks acima de 500 kB e base Browserslist desatualizada. Não houve alteração em backend de produção, dependências, Prisma, migrations, Deep Search ou nas tags publicadas.

## Avaliação local em PowerShell

A instalação de origem deve estar em v3.3.1 com suas 21 migrations em dia. Salve os atendimentos e feche abas em edição. Para avaliar antes da publicação, extraia o pacote de revisão em uma pasta fora do Git, como `$HOME\Downloads\DeskHub-3.3.2`. Use o mesmo projeto Compose da instalação. O bundle contém apenas os commits locais após v3.3.1. Execute por etapas e interrompa se houver erro.

```powershell
Set-Location 'K:\Projetos\DeskHub'
$ErrorActionPreference = 'Stop'
function Confirmar-DeskHub {
  if ($LASTEXITCODE -ne 0) { throw "Comando interrompido com código $LASTEXITCODE" }
}
git status --short --branch
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw 'Revise o trabalho local antes de continuar.' }
if ((git rev-parse HEAD) -ne '5fc34de4638c72da9956d2acdedaeaf153956ab2') { throw 'Base diferente da 3.3.1. Não prossiga automaticamente.' }
$bundle = Join-Path $HOME 'Downloads\DeskHub-3.3.2\DeskHub-3.3.2.bundle'
git bundle verify "$bundle"
Confirmar-DeskHub
git fetch "$bundle" refs/heads/release/3.3.2
Confirmar-DeskHub
git diff --stat HEAD FETCH_HEAD
git switch --detach FETCH_HEAD
Confirmar-DeskHub
docker compose build frontend
Confirmar-DeskHub
docker compose up -d --no-deps --force-recreate frontend
Confirmar-DeskHub
docker compose ps
docker compose logs --tail 40 frontend
docker compose exec -T frontend node -p "require('./package.json').version"
Confirmar-DeskHub
```

Para retornar à main, confira a árvore limpa e execute os comandos abaixo. A branch main local permanece no commit original. Nenhum comando de banco é necessário. O procedimento é orientação para avaliação e não foi executado no Windows do usuário.

```powershell
if (git status --porcelain) { throw 'Preserve as alterações antes de retornar.' }
git switch main
Confirmar-DeskHub
docker compose build frontend
Confirmar-DeskHub
docker compose up -d --no-deps --force-recreate frontend
Confirmar-DeskHub
```
