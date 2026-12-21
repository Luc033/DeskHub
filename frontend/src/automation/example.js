export function example(preset, template, vars) {
  const [code, message] = ['codigo_rejeicao', 'resolucao_rejeicao'].map(
    (name) => vars.find((v) => v.kind === 'slot' && v.name === name)?.id,
  );
  return [
    {
      id: 'base',
      kind: 'action',
      field: 'tratativa',
      mode: 'set',
      parts: [{ kind: 'hub', ref: template || '' }],
      next: 'select',
    },
    {
      id: 'select',
      kind: 'action',
      field: 'descricao',
      mode: 'select',
      target: 'XXX',
      occurrence: 'first',
      parts: [],
      next: 'gate',
    },
    { id: 'gate', kind: 'await', field: 'descricao', parts: [], next: 'number' },
    {
      id: 'number',
      kind: 'extract',
      method: 'numberBetween',
      left: preset?.description.split('XXX')[0] || 'rejeição ',
      right: preset?.description.split('XXX')[1] || ' em NF-e',
      index: 1,
      name: 'codigo',
      slot: code,
      parts: [{ kind: 'field', ref: 'descricao' }],
      next: 'command',
    },
    {
      id: 'command',
      kind: 'transform',
      method: 'join',
      name: 'comando',
      parts: [
        { kind: 'text', text: 'rejeicao-' },
        { kind: 'output', ref: 'number' },
      ],
      next: 'message',
    },
    {
      id: 'message',
      kind: 'lookup',
      name: 'orientacao',
      entity: 'Mensagem',
      slot: message,
      parts: [{ kind: 'output', ref: 'command' }],
      next: 'end',
    },
  ];
}
