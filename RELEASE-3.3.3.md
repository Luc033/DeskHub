# DeskHub 3.3.3

Os atendimentos finalizados voltam a usar o mesmo formulário dos atendimentos em andamento. Descrição, ticket, CNPJ, atalhos, tratativa e anotações permanecem visíveis em modo somente leitura. A prévia e o Markdown bruto continuam disponíveis. **Copiar e fechar** preserva a tratativa original.

## Atualização da 3.3.2 no PowerShell

Salve seu trabalho antes de atualizar. Com o backend e o PostgreSQL em execução e as migrations da 3.3.2 já aplicadas, apenas o frontend precisa ser recriado.

```powershell
Set-Location K:\Projetos\DeskHub
if (git status --porcelain) { throw 'Preserve as alterações locais antes de atualizar.' }
git switch main
if ($LASTEXITCODE) { throw 'Falha ao selecionar main.' }
git pull --ff-only origin main
if ($LASTEXITCODE) { throw 'Falha ao atualizar main.' }
docker compose up -d --build --no-deps --force-recreate frontend
if ($LASTEXITCODE) { throw 'Falha ao atualizar o frontend.' }
docker compose exec -T frontend node -p "require('./package.json').version"
```

Recarregue com Ctrl + Shift + R. Esta versão não adiciona migrations.

## Validação

Lint e build de produção aprovados. Passaram 23 testes de frontend e 5 de backend e integração com dados sintéticos e PostgreSQL 16 isolado. A suíte incluiu Chromium e Firefox ESR. No Chromium, os testes verificaram o formulário pela lista e pela busca, o bloqueio de edição, a ausência de gravação automática, a cópia do Markdown e a falha da área de transferência ao finalizar. O build emitiu avisos sobre o tamanho do pacote e a base do Browserslist. O procedimento em PowerShell não foi executado no Windows do usuário.
