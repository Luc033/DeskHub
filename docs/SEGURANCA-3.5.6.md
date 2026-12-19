# Sessões, privacidade e serviços

## Sessões

Acesso pelo mesmo host HTTPS na porta 5173. O cliente envia as credenciais somente para /api/ da própria origem. O servidor usa __Host-deskhub, HttpOnly, Secure, SameSite Strict, Path=/ e nove horas. Não há Domain compartilhado nem JWT no JSON. Tokens anteriores são incompatíveis com a nova finalidade browser-v2. A chave legada do localStorage é removida na abertura. É necessário novo login. O IP e localhost mantêm sessões e rascunhos independentes.

Login e registro exigem Origin permitido e um cabeçalho personalizado. As escritas também recusam Sec-Fetch-Site não same-origin, se presente. Uma página externa não pode enviar cabeçalhos personalizados sem preflight. O serviço não permite credenciais CORS entre origens. As requisições protegidas, exceto a consulta inicial GET /me, exigem também um marcador derivado da sessão atual. Esse marcador em memória não autoriza acesso sem o cookie. O servidor consulta o papel atual e a revogação a cada requisição. Encerramento remoto tem efeito na próxima chamada, sem interromper trabalho já aceito. Sair offline não garante revogação. Confirme a ação quando a conexão voltar.

O cliente central rejeita redirecionamento e destinos externos. GET tem prazo de 30 segundos. Uploads e escritas não recebem repetição automática. A fila do atendimento mantém a revisão, o usuário e a verificação da sessão. 401 invalida o estado local. 403 comum preserva a sessão, exceto se houver mudança do marcador. Outras abas recebem um aviso sem credencial. A extensão de conteúdo não recebe o cookie. Não se encontrou consumidor Bearer na extensão inspecionada fora do middleware antigo. A homologação da extensão instalada continua pendente.

## Consulta de CEP

GET /api/cep/80010000 ou /api/cep/80010-000 com autenticação. O backend acessa somente https://viacep.com.br/ws/{oito dígitos}/json/ sem seguir redirecionamento. Retorna cep formatado, logradouro, complemento, unidade, bairro, localidade, uf, estado, regiao, ibge, gia, ddd e siafi. Campos opcionais ausentes viram string vazia. Códigos 400, 401, 404, 429, 502, 503 e 504 indicam respectivamente parâmetro, sessão, inexistência, limite, conteúdo inválido, indisponibilidade e timeout.

O limite por conta é 20/minuto. Parâmetros opcionais do processo backend são CEP_CACHE_SECONDS=86400, CEP_CACHE_SIZE=1000, CEP_CONCURRENT=4, CEP_PER_MINUTE=60 e CEP_TIMEOUT_MS=5000. O LRU só guarda êxitos, consultas iguais compartilham uma promessa e cada consumidor descarta respostas ultrapassadas. Limites são por processo. Não multiplicar réplicas sem rever os contadores. O navegador não precisa de permissão CSP para o ViaCEP.

## Privacidade e retenção

| Dado | Finalidade e acesso | Revisão |
|---|---|---|
| Atendimento, KPI, anotações, contatos e sócios de snapshots | Histórico e suporte do proprietário, exibidos nas abas de consulta | Reavaliar a finalidade a cada 180 dias. Sem expurgo automático. |
| Rascunho e preferências | Recuperação na conta e origem corretas | Revisão após sete dias. Usar perfil individual e disco cifrado. |
| XML e ZIP | Análise sob demanda no serviço interno | Limites de tamanho e duas análises por processo. Não guardar os arquivos como logs. |
| CEP e consultas negativas de CNPJ | Reduzir chamadas. CEP sem usuário no cache, dados pessoais de snapshots separados | LRU de 24 horas para CEP. Parâmetros CNPJ no Compose. |
| IA | Categorização com opt-in explícito | Manter desativada até autorização. Filtrar identificadores não anonimiza texto livre. |
| Eventos e sessões | Diagnóstico administrativo e revogação | Revisão de eventos em 90 dias e sessões inativas em 30. Falhas amostradas uma por minuto por processo. Sem credenciais no evento. |
| Logs locais e backups | Operação e recuperação restritas ao operador | Docker 3 arquivos de 10 MB por serviço. Rever logs do host e proxy separadamente. Plano de 7 diários e 4 semanais. |

scripts/retention.example.json é uma política de revisão, não um expurgo ativo. Parâmetros executáveis de cache, logs e planejamento são configurados nos respectivos serviços e scripts. Sem autorização, não apagar históricos. O painel mostra as 30 últimas ocorrências para o administrador. Não é uma trilha inviolável nem um histórico completo de falhas. Não captura alterações feitas diretamente no PostgreSQL. A identificação de aparelho é aproximada e não há rastreamento de última atividade.

O conteúdo de rascunhos permanece em texto local, protegido pela separação de conta na interface, não contra alguém com acesso ao perfil nem contra XSS ativo. Criptografia adiada até haver recuperação de chave independente do navegador. Uma chave fixa no bundle ou gravada ao lado do rascunho não atende ao requisito.

## Resposta a incidentes

Revogue credenciais expostas, revise acessos e preserve evidências em local privado. Para referências históricas e caches, siga a [orientação do GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository). Coordene qualquer reescrita do histórico com os colaboradores. Consulte a [política de segurança](../SECURITY.md) antes de comunicar uma vulnerabilidade.
