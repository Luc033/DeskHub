# DeskHub 3.5.7

## 1. Verificações antes de publicar

O workflow verifica a árvore atual e o intervalo de commits, testa as imagens e usa PostgreSQL descartável. Os testes de navegador usam CHROME_BIN e FIREFOX_BIN. O script ci-tests.sh exige a base deskhub_test no loopback e limita cada arquivo a cinco minutos e o cenário TLS a três. O relatório TAP identifica o último arquivo executado. Ao investigar o cancelamento da 3.5.6, o erro de lançamento foi simulado nos testes de editores e emojis. Ambos terminaram com erro sem esperar o limite. O log antigo não comprova qual falha iniciou o travamento.

Validar quality e images no GitHub antes de exigir os dois checks na main, bloquear force push e exclusão e revisar as permissões de exceção. Nenhuma regra remota foi ativada. Revisar os PRs do Dependabot por compatibilidade. Prisma e cliente passam a formar um grupo. A mudança de versão principal do Node nos Dockerfiles continua manual. As bases de produção foram fixadas pelos digests registrados nos builds anteriores. As atualizações dos pacotes durante o build ainda podem mudar o resultado.

## 2. Histórico e credenciais

Execute python scripts/audit-history.py em clone local completo. O script conta referências e nomes de arquivos por padrão, sem imprimir nomes ou conteúdo. As pontas de branches locais e remotas podem representar o mesmo commit. Não detecta todos os dados sensíveis, segredos embutidos, caches nem referências ausentes do clone. A CI recusa caminhos suspeitos novos na árvore e usa Gitleaks. Preserve o inventário detalhado fora do repositório.

Confirmar no provedor a revogação de credenciais expostas. Avaliar com o responsável a remoção das exportações antigas e o contato com o suporte. Não há reescrita, exclusão ou envio automático.

## 3. Backup e recuperação

Pré-requisitos no Windows são PowerShell 7.4+, Docker Desktop, age e age-keygen no PATH. Para ensaio, use uma sessão separada com a imagem local deskhub-postgres:16.16-r1 e sem variáveis de produção. Execute `pwsh -NoProfile -File scripts/test-recovery.ps1`. O script usa projeto aleatório sem rede, PostgreSQL em memória e dados de exemplo. Testa a tarefa com WhatIf, verifica a restauração e altera somente a cópia de teste para confirmar a detecção de corrupção. Os arquivos sintéticos ficam na pasta temporária do usuário para inspeção.

Para uma futura ativação, preserve a identidade age em cofre separado e valide a recuperação antes de depender do backup. Use pastas privadas fora do Git com ACL apenas do operador e SYSTEM. Crie previamente a pasta exclusiva de relatório. Salve a senha do papel de backup usando a mesma conta Windows da tarefa, sem gravar a senha em texto claro.

~~~powershell
Read-Host -AsSecureString | ConvertFrom-SecureString | Set-Content -NoNewline C:\Privado\backup.dpapi
~~~

Modelo de configuração privada. Substitua o projeto e o destinatário pela configuração verificada. Para testar TLS inclua também address (IP da LAN) e rootCertificate (caminho do certificado público).

~~~json
{
  "project": "deskhub",
  "recipient": "age1substituir",
  "directory": "C:/Privado/Copias",
  "credential": "C:/Privado/backup.dpapi",
  "reportDirectory": "C:/Privado/Relatorio"
}
~~~

Use `./scripts/daily-backup.ps1 -Config C:/Privado/backup.json -Register -At 18:00 -WhatIf` para simulação. Sem Register, o script executa um backup. Remover WhatIf com Register cadastra a tarefa para a conta conectada, sem elevação. Só ativar após autorização e ensaio, usando uma instalação estável. A tarefa não substitui uma já existente. A chave privada age não é usada pelo agendamento. A política de retenção continua em modo de revisão. Não há exclusão automática.

Para validar uma cópia, use protected-backup.ps1 com Archive, Directory e Identity em máquina de recuperação isolada. O manifesto registra o teste. A soma SHA-256 verifica integridade contra o manifesto local e não autentica um manifesto adulterado. Guarde uma segunda cópia fora do equipamento. O ensaio sintético não substitui um exercício de recuperação de desastre.

## 4. Diagnóstico

O relatório operations-report.ps1 recebe Directory, ReportDirectory e EnvironmentName igual ao projeto. Pode ser executado após uma restauração ou junto do backup. A verificação de disco considera o pior estado das unidades. A consulta do Docker pode ficar indisponível. Para verificar TLS informe Address e RootCertificate. A renovação é indicada quando falta menos de uma hora para a folha expirar ou menos de 30 dias para a raiz.

No perfil privado, adicione docker-compose.monitor.yml por último e defina DESKHUB_REPORT_DIR para a pasta exclusiva de status.json. Nunca monte a pasta pai, configuração, credenciais, certificados privados, backups ou socket Docker. Confira docker compose config -q e os mounts. O arquivo é opcional, somente leitura, com campos permitidos e limite de 4 KiB. O painel administrativo sinaliza dados e cópias com mais de 26 horas. O painel mostra a última restauração registrada entre as cópias íntegras, que pode ser anterior à última cópia.

## 5. Sessões e privacidade

Na atualização futura, com backup validado, use o migrador da 3.5.6 com a imagem da 3.5.7. Não recrie papéis. A única migration adiciona AuthSession.lastActiveAt opcional. A versão anterior pode continuar com a coluna extra. A atividade mede requisições autenticadas, inclusive automáticas, e limita gravações a uma por sessão a cada cinco minutos. Não estende a expiração. A identificação do navegador é aproximada. A revisão de rascunhos com mais de sete dias usa somente a conta atual e não apaga nem envia o conteúdo. O filtro de falhas considera os últimos 30 eventos amostrados.

## Validação e limites

Em laboratório foram exercitados instalação nova, upgrade da 3.5.6 com migrador separado, falha de abertura do navegador, Chromium, Firefox ESR, autenticação HTTPS, CSRF, revogação, clipboard, autosave, restrição administrativa e restauração sintética. O monitor de TLS de produção não foi executado. Permanecem fora deste ensaio a execução remota, a limpeza de histórico, a instalação em Windows limpo, dispositivos móveis, extensão real, saturação com NF-e representativa e restauração operacional.
