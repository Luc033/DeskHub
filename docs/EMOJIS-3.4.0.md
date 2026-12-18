# Inventário e contrato do catálogo

Base b586d93 (v3.3.4), main 324de8f acrescenta só a especificação. A tabela Emoji original permite proprietários nulos, comandos ausentes e duplicatas. GET pessoal continua um array. EmojiController passa de exclusão física a arquivo. AuthController mantém as restrições de proprietário existentes. Os utilitários antigos de limpeza global e importação de JSON não são backup nem restauração de preferências. Usar apenas pg_dump e pg_restore para o catálogo completo.

App, Emojis e Attendances tinham payloads parciais e consulta própria. O provider autenticado passa a alimentar também useAutocomplete, AutocompletePopover e o seletor substituto de IconPicker. O parser fornece a chave literal para o widget, sem interferir em attendanceTriggers, clipboard ou extensão. Não há consumidor adicional de emojis na extensão.

Padrão virtual com id default:chave. Sobrescrita por usuário em Emoji, nunca seed. Cada destino tem no máximo uma aparência do usuário em EmojiVisual, sem nome, comando ou capacidade de inserção. Mudar value não remove essa chave. O histórico compartilha mudanças explícitas de aparência sem reescrever Markdown. Prioridade pessoal sobre manifesto, depois Image. Registrar uma tentativa revertida no histórico do Prisma não equivale a uma migration ativa.
