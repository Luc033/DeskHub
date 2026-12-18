# Inventário e contrato do catálogo

Base b586d93 (v3.3.4), main 324de8f acrescenta só a especificação. A tabela Emoji original permite proprietários nulos, comandos ausentes e duplicatas. GET pessoal continua um array. EmojiController passa de exclusão física a arquivo. AuthController mantém as restrições de proprietário existentes. Os utilitários antigos de limpeza global e importação de JSON não são backup nem restauração de preferências. Usar apenas pg_dump e pg_restore para o catálogo completo.

App, Emojis e Attendances tinham payloads parciais e consulta própria. O provider autenticado passa a alimentar também useAutocomplete, AutocompletePopover e o seletor substituto de IconPicker. O parser fornece a chave literal para o widget, sem interferir em attendanceTriggers, clipboard ou extensão. Não há consumidor adicional de emojis na extensão.

Padrão virtual com id default:chave. Sobrescrita por usuário em Emoji, nunca seed. Cada destino tem no máximo uma aparência do usuário em EmojiVisual, sem nome, comando ou capacidade de inserção. Mudar value não remove essa chave. O histórico compartilha mudanças explícitas de aparência sem reescrever Markdown. Prioridade pessoal sobre manifesto, depois Image. Registrar uma tentativa revertida no histórico do Prisma não equivale a uma migration ativa.

## API e persistência

Em /api/emojis, GET lista pessoais ativos. GET /catalog devolve items de gestão, visuals e version. POST cria, PUT /:id edita, DELETE /:id arquiva, PUT /:id/restore reativa e PUT /:id/reset restaura. Para padrões use default:chave. Reset pessoal só restaura o visual de uma URL padrão. Os IDs virtuais continuam estáveis mesmo com sobrescrita. As leituras são no-store. A API não aceita userId nem aliases do cliente.

O cliente envia version para detectar concorrência. Há também revision por registro. Clientes antigos sem nenhum token usam a última escrita serializada. A transação trava a conta e verifica o hash do catálogo. A tabela EmojiVisual mantém um registro por proprietário e SHA-256 do destino com comparação literal antes da escrita. Até 5.000 destinos com até 4.096 unidades UTF-16. Excesso gera conflito sem descarte. Arquivar não remove a referência. O índice único permite múltiplos NULL no campo defaultKey. Órfãos permanecem sem proprietário.

As variantes permanecem em Pessoais. Na inserção, a mesma tripla nome/comando/código aparece uma vez. O destino pessoal representa o padrão inclusive se arquivado, evitando reaparecimento automático. O filtro Padrões permite gerenciar a definição virtual. Comandos novos conflitantes são recusados salvo substituição do mesmo destino padrão. Em colisões legadas, o pessoal aparece antes do virtual e a interface permite escolher. Busca ignora acentos e caixa. Inserir nunca copia. Copiar código usa o valor literal.

A fonte é defaults.json e groups.json em frontend/src/features/emojis. Para distribuir os mesmos dados nos dois contextos Docker, execute node scripts/emoji-manifest.cjs e confira com --check na raiz. Este passo reutiliza linkAt do parser. O mapa atualiza o widget via StateEffect sem recompilar o documento. BroadcastChannel envia só invalidação, com recarga no foco. A sessão mantém sua última resposta em falhas. Não há atualização instantânea entre dispositivos.

## 20 padrões

|Nome|Comando|Markdown|Símbolo|Cor|
|---|---|---|---|---|
|Preferências locais|:preferencias-local|`![preferencias](images/cog.png)`|Settings|neutral|
|Central|:central|`![central](https://i.imgur.com/QrLDGGi.png)`|LayoutGrid|neutral|
|Carrinho multi|:carrinho-multi|`![carrinho_multi](https://i.imgur.com/nMDpGVa.png)`|ShoppingCart|neutral|
|Lixeira cinza|:lixeira-c|`![lixeiraC](https://i.imgur.com/ByqZL9P.png)`|Trash2|neutral|
|Três pontos horizontais|:tres-pontos-h|`![3_pontos_h](https://i.imgur.com/WQNuHi9.png)`|Ellipsis|neutral|
|Três pontos verticais|:tres-pontos-v|`![3_pontos_v](https://i.imgur.com/l4UXENt.png)`|EllipsisVertical|neutral|
|Calendário|:calendario|`![calendario](https://i.imgur.com/hBDNcCj.png)`|CalendarDays|info|
|Central de ajuda|:central-ajuda|`![central_de_ajuda](https://i.imgur.com/pzSZY86.png)`|CircleHelp|info|
|Filtro|:filtro|`![filtro](https://i.imgur.com/rFEAmVU.png)`|Filter|neutral|
|Impressão|:impressao|`![impressao](https://i.imgur.com/aunjIrz.png)`|Printer|neutral|
|Lixeira vermelha|:lixeira-v|`![lixeiraV](https://i.imgur.com/T645Hry.png)`|Trash2|danger|
|Notificações|:notificacoes|`![notificacoes](https://i.imgur.com/0n7oVZu.png)`|Bell|neutral|
|Observação|:obs|`![OBS](https://i.imgur.com/31vsBxp.png)`|TriangleAlert|warning|
|Aviso|:aviso|`![AVISO](https://i.imgur.com/SB3UPqf.png)`|TriangleAlert|warning|
|Atenção|:atencao|`![ATENÇÃO](https://i.imgur.com/r5k6yyb.png)`|TriangleAlert|danger|
|Dica|:dica|`![DICA](https://i.imgur.com/V0FRmo0.png)`|Info|info|
|Link externo|:link-externo|`![link-externo](https://i.imgur.com/nNLVZJT.png)`|ExternalLink|info|
|Preferências|:preferencias-externo|`![preferencias](https://i.imgur.com/Le8CcsI.png)`|Settings|neutral|
|Central de extensões|:central-extensoes|`![central_de_extensoes](https://i.imgur.com/eFyEeE0.png)`|LayoutGrid|neutral|
|Sair|:sair|`![sair](images/sign-out.png)`|LogOut|danger|

## 47 símbolos locais

### Navegação

Settings, LayoutGrid, Ellipsis, EllipsisVertical, ExternalLink, LogOut, Menu, House, Search

### Avisos

TriangleAlert, CircleHelp, Info, Bell, CalendarDays, CircleCheck, CircleX, Lock, Clock, Heart, Star

### Produtos

ShoppingCart, ShoppingBag, Tag, Archive, Package, Truck

### Documentos

Printer, FileText, Folder, ClipboardList, Download, Upload

### Financeiro e contatos

CreditCard, Banknote, UserRound, Phone, Mail, MessageSquare

### Ações

Filter, Trash2, Image, Plus, Minus, Pencil, Save, Bookmark, Check
