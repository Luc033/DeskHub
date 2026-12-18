# DeskHub 3.5.3 — Cópia da descrição formatada

No modal de atendimento, pressione **Ctrl + Alt esquerdo + B** ou **Ctrl + Alt esquerdo + D** para copiar o mesmo texto do botão **Copiar Descrição Completa**. As duas combinações aparecem na coluna **Área de transferência** e funcionam também em atendimentos finalizados.

No Ubuntu, prefira **Ctrl + Alt esquerdo + B**. Em ambientes que reservam Ctrl + Alt + D para mostrar a área de trabalho, o navegador não recebe essa combinação.

| Descrição | Ticket | Texto copiado |
|---|---|---|
| Emissão de NF-e | #00123 | `Auxílio referente Emissão de NF-e \| referente ticket #00123` |
| Emissão de NF-e | Sem número | `Auxílio referente Emissão de NF-e` |

O botão e o teclado usam a mesma função de cópia, inclusive para descrição vazia, e exibem a mesma confirmação. A cópia usa os valores atuais, mantém o foco e a seleção e não solicita salvamento nem finalização. Uma edição anterior ainda pode ser salva automaticamente no horário previsto.

**Alt esquerdo + D** continua focando o campo e iniciando a sequência de descrições predefinidas. O novo comando exige Ctrl e não usa AltGr. Com a ajuda, o seletor ou outro diálogo bloqueando os atalhos do atendimento, feche esse painel antes de copiar.

A atualização da 3.5.2 não requer novas dependências, migrations ou mudanças no banco. Os demais comandos estão no [guia de atalhos](docs/ATALHOS-3.5.0.md).
