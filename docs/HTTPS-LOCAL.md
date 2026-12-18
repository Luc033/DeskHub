# DeskHub 3.5.5 em HTTPS na rede privada

## Endereços de exemplo

Substitua o IP e a sub-rede dos exemplos pelos da instalação. Use https://localhost:5173 no servidor e https://192.168.1.100:5173 nos dispositivos do Wi-Fi autorizado. O servidor também aceita https://127.0.0.1:5173. Use o endereço exato. Cada nome ou IP tem seu próprio certificado com o SAN correspondente. O perfil local dispensa domínio, assinatura paga, túnel e acesso público.

O Caddy roda na conta Windows do operador. Ele atende TCP 5173 no loopback IPv4 e no IP privado. A regra de entrada do Windows limita a conexão ao executável do Caddy, interface Wi-Fi, perfil Privado, IP local e origem 192.168.1.0/24. O Caddy também verifica a origem da conexão. Qualquer dispositivo nessa sub-rede pode chegar à tela de login. Para limitar a aparelhos específicos, reserve endereços no DHCP e reduza a lista de origens no firewall e no Caddy. Não faça redirecionamento no roteador ou exposição por túnel.

No Docker Desktop aparece 127.0.0.1:15173 → 5173. Essa porta de loopback liga o Caddy ao Nginx estático e exige um cabeçalho privado sobrescrito pelo proxy. Acesso direto recebe 403. O Nginx remove esse cabeçalho antes de encaminhar /api/ ao backend. Banco, API e NF-e continuam sem portas publicadas. A aplicação não usa a porta 443. Vite deve permanecer desligado nesse perfil.

## Instalar a raiz nos dispositivos

1. No servidor, abra `%LOCALAPPDATA%\DeskHub\Local355\HTTPS`. Transfira **somente DeskHub-Root.cer** por mídia ou canal confiável. Não envie a pasta, logs, configurações nem chaves. A raiz instalada pode validar outros sites também. Instale apenas em aparelhos autorizados.
2. Confira o SHA-256 por canal independente, comparando com `Get-FileHash .\DeskHub-Root.cer -Algorithm SHA256` executado no servidor. Se for diferente, não instale.
3. No Windows, importe em Usuário Atual → Autoridades de Certificação Raiz Confiáveis. Também é possível usar `Import-Certificate -FilePath .\DeskHub-Root.cer -CertStoreLocation Cert:\CurrentUser\Root`. A conta do servidor já recebeu a raiz.
4. No Android, procure em Segurança por Criptografia e credenciais → Instalar certificado → Certificado de CA. Escolha o arquivo e valide a identidade. O nome dos menus varia. Alguns aplicativos não confiam em raízes do usuário.
5. Em iPhone ou iPad, instale o perfil recebido em Ajustes. Depois acesse Geral → Sobre → Certificados Confiáveis e ative a confiança para essa raiz, conforme o [guia da Apple](https://support.apple.com/pt-br/102390).
6. No macOS, importe no Acesso às Chaves e configure a confiança SSL dessa raiz. No Ubuntu, converta o DER usando `openssl x509 -inform DER -in DeskHub-Root.cer -out deskhub.crt`, copie o CRT para /usr/local/share/ca-certificates/ e execute `sudo update-ca-certificates`. Se o navegador usar repositório próprio, importe a raiz em Autoridades.
7. Reinicie o navegador. Abra https://192.168.1.100:5173/api/health e verifique se a conexão é confiável. Diante de alerta, interrompa e confira data, IP, SAN e impressão digital da raiz. Nunca ignore o aviso. Remova a raiz dos aparelhos que deixarem de ser autorizados.

## Manutenção no Windows

O diretório privado HTTPS contém caddy.exe, Caddyfile, Start-DeskHub.ps1, internal.conf, proxy.key e o armazenamento persistente data\Caddy. O arquivo lan.yml ativo fica um nível acima, referenciado pelo .env local. A configuração privada fica fora do Git. Preserve a ACL limitada à conta do operador e SYSTEM. Guarde cópia criptografada offline das configurações e da PKI, separada do banco. Não monte a chave da CA no Docker nem distribua a chave intermediária.

O atalho DeskHub HTTPS em shell:startup inicia o proxy ao entrar na conta Windows com o Wi-Fi privado disponível. O Docker Desktop também precisa estar ativo. Após iniciar a rede, se necessário execute no PowerShell da mesma conta:

```powershell
$h = "$env:LOCALAPPDATA\DeskHub\Local355\HTTPS"
& "$h\Start-DeskHub.ps1"
Invoke-RestMethod https://localhost:5173/api/health
Invoke-RestMethod https://192.168.1.100:5173/api/health
```

O script define o local da PKI e lê a chave do proxy. Não inicie o Caddy com outro diretório de dados. A administração HTTP e os redirecionamentos automáticos ficam desativados. O [Caddy](https://caddyserver.com/docs/automatic-https) renova os certificados de serviço de curta duração enquanto está ativo. Confira o vencimento da raiz instalada no gerenciador de certificados. Antes do vencimento, distribua a nova raiz verificada e retire a antiga após a transição. Se a chave privada for comprometida, remova imediatamente a confiança em todos os aparelhos e substitua a PKI.

Reserve o IP do servidor no DHCP. Se ele mudar, atualize bind, nomes e sub-rede no Caddyfile, a verificação do IP no script de início, a regra de firewall e CORS_ORIGINS no .env. Use origens HTTPS exatas com 5173. Recrie apenas o backend para aplicar o CORS. Reinicie somente o processo do Caddy desta instalação pelo script. Ele emitirá o certificado para o novo IP. Confira SAN, confiança e acesso antes de liberar uso. Não abra uma regra geral para resolver problemas de conexão.

## Validação e sessões

HTTP, HTTPS e portas diferentes têm armazenamentos separados. Faça novo login. Rascunhos locais da origem antiga não são migrados automaticamente. Não transfira tokens entre origens. A versão 3.5.5 usa Bearer revogável em localStorage. O teste de login não recebeu cookies. A migração para HttpOnly permanece pendente de validação conjunta de CSRF, extensões, rascunhos e sincronização entre abas.

Em cada cliente físico, valide a cadeia TLS e o acesso autenticado. Em ambiente de teste, alterne Ligações e Tickets, crie um registro fictício, aguarde o ID no rodapé, copie o ID e a descrição, recarregue a página e confira o registro salvo. Encerre a sessão e verifique o bloqueio da API. O teste com outro navegador no servidor ou em contêiner não comprova o caminho pelo ponto de acesso Wi-Fi.

## Alternativa opcional com Let's Encrypt

Com domínio sob seu controle, configure um nome interno resolvido pelo DNS da LAN para o IP privado. Use uma compilação do Caddy com o módulo DNS do provedor e validação [DNS-01](https://letsencrypt.org/docs/challenge-types/). Restrinja a credencial à alteração do TXT de _acme-challenge, preferencialmente numa zona delegada. Mantenha-a fora do repositório. A emissão e a renovação precisam de acesso de saída à AC e ao DNS público. Não abra portas de entrada na internet. Mantenha o bind e o firewall privados e use o nome HTTPS com :5173 nas origens permitidas. O nome poderá aparecer em registros públicos de transparência. Esse certificado não cobre localhost nem IPs privados. Preserve a CA local para esses endereços.
