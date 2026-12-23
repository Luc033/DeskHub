export type Part =
  | { kind: 'text'; text: string }
  | { kind: 'field' | 'variable' | 'hub'; ref: string }
  | { kind: 'output'; ref: string; port?: HubPort | `result:${string}` };
type Span = { from: number; to: number; id: string; token: string };
type Content = { text: string; spans: Span[] };
type Item = {
  id: string;
  kind: string;
  command?: string;
  title?: string;
  topic?: string;
  text: string;
};
type Library = { hub: Item[]; bindings?: Record<string, Content> };
type Options = { method: string; left?: string; right?: string; index?: number; count?: number };
type HubPort = 'value' | 'command' | 'item' | 'found' | 'title' | 'topic' | 'registered';
export type HubResult = {
  id: string;
  property: HubPort;
  name: string;
  slot?: string;
  optional?: boolean;
  fallback?: string;
};
export type Ports = {
  value: string;
  found: boolean;
  item?: string;
  command?: string;
  title?: string;
  topic?: string;
  registered?: string;
  [key: `result:${string}`]: string | boolean;
};
export type DataNode = Options & {
  id: string;
  kind: 'extract' | 'transform' | 'assign' | 'lookup' | 'switch' | 'stop' | 'await';
  parts: Part[];
  slot?: string;
  entity?: 'Mensagem' | 'Rota' | 'Link' | 'Emoji';
  results?: HubResult[];
  byId?: boolean;
  ref?: string;
  fallback?: string;
  optional?: boolean;
};
export const keyOf = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export function extract(
  input: string,
  { method, left = '', right = '', index = 1, count = 1 }: Options,
): string {
  if (method === 'slice')
    return Array.from(input)
      .slice(index - 1, index - 1 + count)
      .join('');
  if (method === 'digits' || method === 'word') {
    const pattern = method === 'digits' ? /[0-9]+/g : /[\p{L}\p{M}]+/gu;
    let k = 0;
    for (const match of input.matchAll(pattern)) if (++k === index) return match[0];
    return '';
  }
  if (!left) return '';
  let at = 0;
  for (let i = 0; i < index; i++) {
    const start = input.indexOf(left, at);
    if (start < 0) return '';
    at = start + left.length;
    if (method === 'before' && i === index - 1) return input.slice(0, start);
  }
  if (method === 'after') return input.slice(at);
  const end = input.indexOf(right, at);
  if (!right || end < 0) return '';
  const piece = input.slice(at, end);
  return method === 'numberBetween' && !/^\d+$/.test(piece) ? '' : piece;
}
export function transform(s: string, { method, left = '', right = '' }: Options): string {
  switch (method) {
    case 'join':
      return s;
    case 'trim':
      return s.trim();
    case 'first':
      return s.trim().split(/\s+/, 1)[0];
    case 'upper':
      return s.toUpperCase();
    case 'lower':
      return s.toLowerCase();
    case 'digits':
      return s.replace(/\D/g, '');
    case 'replace': {
      if (!left) throw Error('Informe o texto a substituir.');
      const pieces = s.split(left);
      if (s.length + (pieces.length - 1) * (right.length - left.length) > 100000)
        throw Error('Saída excessiva.');
      return pieces.join(right);
    }
    default:
      throw Error('Transformação inválida.');
  }
}
// One index per execution, scoped to the authenticated Studio response.
export function createLookup(lib: Library) {
  const index = new Map<string, Item[]>();
  function add(key: string, item: Item) {
    const rows = index.get(key) || [];
    rows.push(item);
    index.set(key, rows);
  }
  for (const h of lib.hub) {
    add(h.kind + ':id:' + h.id, h);
    if (h.command?.trim()) add(h.kind + ':key:' + keyOf(h.command), h);
  }
  return (node: DataNode, input: string) => {
    const rows =
      index.get(node.entity + (node.byId ? ':id:' + node.ref : ':key:' + keyOf(input))) || [];
    if (rows.length > 1)
      throw Error('Comando duplicado. Corrija o catálogo ou escolha um item por ID.');
    if (!rows.length && node.byId) throw Error('Referência excluída ou indisponível.');
    const item = rows[0];
    const saved = item && lib.bindings?.[item.id];
    return {
      item,
      command: node.byId ? item.command || '' : input,
      spans: saved && saved.text === item.text ? saved.spans : [],
    };
  };
}
export function readPort(p: Extract<Part, { kind: 'output' }>, outputs: Map<string, Ports>) {
  const ports = outputs.get(p.ref);
  if (!ports) throw Error('Resultado indisponível neste caminho.');
  if (!Object.hasOwn(ports, p.port || 'value')) throw Error('Saída removida.');
  const value = ports[p.port || 'value'];
  if (value === undefined) throw Error('Porta indisponível.');
  return String(value);
}
