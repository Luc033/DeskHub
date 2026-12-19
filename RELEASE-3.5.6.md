# DeskHub 3.5.6 • Segurança, sessões e estabilidade

**Faça um novo login após atualizar.** A sessão usa um cookie protegido por HTTPS. O servidor exige proteção de origem e de sessão para as gravações. Nas configurações, abra **Segurança e infraestrutura** para consultar e encerrar sessões. O administrador também vê os eventos recentes e o diagnóstico dos serviços.

## Compatibilidade com Firefox

Corrigimos a falha “Origem ou proteção CSRF inválida” no login pelo Firefox. O cliente preserva a origem nas gravações e continua bloqueando destinos externos e redirecionamentos. O servidor mantém a validação CSRF. O login foi confirmado no Firefox do Ubuntu pela rede local com HTTPS na porta 5173.

## Serviços e infraestrutura

A Busca CEP passa pelo backend, com cache limitado. A NF-e controla duas análises simultâneas tanto no encaminhamento quanto na execução. A versão inclui perfis separados para banco e backup, cópia criptografada opcional, limites dos containers e verificação automatizada de dependências.

## Atualização a partir da 3.5.5

Faça backup do banco antes de atualizar. Antes de instalar, leia o [guia de atualização](docs/OPERACAO-3.5.6.md) e a [matriz](AUDITORIA-3.5.6.md). Há uma migration aditiva. A instalação antiga precisa de preparação explícita de usuários, permissões e proxy. Preserve os rascunhos no mesmo perfil do navegador e na mesma origem HTTPS. A troca de host não transfere os dados locais.
