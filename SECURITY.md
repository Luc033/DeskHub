# Segurança do DeskHub

Relate incidentes em canal privado ao mantenedor. Não abra uma issue com logs, tokens, XML, dumps ou dados de clientes. Indique versão, componente e reprodução com dados fictícios.

A atualização exige rotação de credenciais expostas, backup privado validado e atualização explícita. Não presuma que tags, forks, imagens, clones ou arquivos de versões anteriores foram saneados.

- [Operação segura, atualização e recuperação](docs/OPERACAO-3.5.5.md)
- [Histórico de exposição](docs/HISTORICO-3.5.5.md)
- [Auditoria e validações](docs/AUDITORIA-3.5.5.md)

Não publique arquivos de ambiente, credenciais, dados profissionais, capturas reais ou backups. Execute a revisão de segredos antes do envio e revise separadamente qualquer arquivo compactado. Restrinja acesso ao host, ao Docker e ao diretório de dados. Use perfil de navegador individual e disco criptografado, pois os rascunhos são locais.


## Candidata 3.5.6

Consulte a [matriz e os riscos residuais](AUDITORIA-3.5.6.md) e o [procedimento de instalação](docs/OPERACAO-3.5.6.md). Não compartilhe dumps, conteúdo profissional ou o diretório da PKI. A remoção de uma credencial do Git não substitui a revogação pelo proprietário. Recuse logins em HTTP. Nunca passe tokens de sessão para extensões ou parâmetros de URL.
