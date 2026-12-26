import catalog from '../catalog.json' with { type: 'json' };
import { display, labels, list } from '../components/values.js';

export const profiles = [
  'Comercial',
  'ICMS',
  'ICMS-ST',
  'FCP',
  'DIFAL',
  'IPI',
  'PIS',
  'COFINS',
  'IBS e CBS',
  'IBS',
  'CBS',
  'Imposto Seletivo',
  'II',
  'ISSQN',
  'Retenções',
  'Outros',
];
export const menu = [
  'Resumo',
  'Comercial',
  'Classificação',
  ...profiles.slice(1, -1),
  'Rastreabilidade',
  'Informações adicionais',
  'Outros',
  'Conferências',
];
export const modes = ['Inspetor fiscal', 'Comparação tributária', 'Agrupamentos'];
export const severity = {
  match: 'Aprovada',
  invalid: 'Atenção',
  difference: 'Divergência',
  unavailable: 'Não avaliada',
  notApplicable: 'Não aplicável',
};
import { norm } from './terms.js';
export { norm };
const names = {
  CST: 'CST',
  CSOSN: 'CSOSN',
  NCM: 'NCM',
  CFOP: 'CFOP',
  CEST: 'CEST',
  xProd: 'Produto',
  cProd: 'SKU',
  nItem: 'Item',
  vProd: 'Valor bruto',
  vBC: 'Base de cálculo',
  pRedBC: 'Redução',
  pICMS: 'Alíquota ICMS',
  vICMS: 'Valor do ICMS',
  orig: 'Origem',
  modBC: 'Modalidade da base',
  vBCST: 'Base ST',
  vICMSST: 'ICMS-ST',
  pICMSST: 'Alíquota ST',
  pRedAliq: 'Redução',
  pAliqEfet: 'Alíquota efetiva',
  vUnCom: 'Valor unitário',
  uCom: 'Unidade',
  qCom: 'Quantidade',
  xNome: 'Nome',
  nNF: 'Número',
  cClassTrib: 'Classificação tributária',
  vNF: 'Total da nota',
  vDesc: 'Desconto',
  vFrete: 'Frete',
  vSeg: 'Seguro',
  vOutro: 'Outras despesas',
  vIBSUF: 'IBS estadual',
  vIBSMun: 'IBS municipal',
  vCBS: 'CBS',
  natOp: 'Natureza da operação',
  vUnid: 'Valor por unidade',
  pDif: 'Diferimento',
  vDif: 'Valor diferido',
};
export function label(tag, meta) {
  const title = Object.hasOwn(names, tag)
    ? names[tag]
    : Object.hasOwn(labels, tag)
      ? labels[tag]
      : meta?.label;
  return title && title.length < 66 ? title : tag;
}
export function group(path) {
  const [, area, tax] = path.split('/');
  const tag = path.split('/').at(-1);
  if (area === 'prod') {
    if (path.includes('/rastro/')) return 'Rastreabilidade';
    if (path.split('/').length > 3) return 'Outros';
    return 'Comercial';
  }
  if (area === 'infAdProd' || area === 'obsItem') return 'Informações adicionais';
  if (area !== 'imposto') return 'Outros';
  if (tax === 'ICMS') {
    if (/FCP/.test(tag)) return 'FCP';
    return tag !== 'CST' && /ST|Substituto/.test(tag) ? 'ICMS-ST' : 'ICMS';
  }
  return (
    {
      ICMSUFDest: 'DIFAL',
      IPI: 'IPI',
      PIS: 'PIS',
      PISST: 'PIS',
      COFINS: 'COFINS',
      COFINSST: 'COFINS',
      IBSCBS: 'IBS e CBS',
      IS: 'Imposto Seletivo',
      II: 'II',
      ISSQN: 'ISSQN',
      retTrib: 'Retenções',
    }[tax] || 'Outros'
  );
}
export function belongs(f, p) {
  if (p === 'ICMS-ST' && f.stContext) return true;
  if (p === 'Classificação')
    return f.group === 'Comercial' && /^(NCM|CEST|CFOP|EXTIPI|cBenef|cEAN|NVE)/.test(f.tag);
  if (p === 'IBS' || p === 'CBS')
    return (
      f.group === 'IBS e CBS' &&
      !new RegExp(p === 'IBS' ? '/(?:g|v|p|q)?CBS' : '/(?:g|v|p|q)?IBS(?!CBS)').test(f.id)
    );
  return f.group === p;
}
export const decimal = (v) => typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v);
const units = (v, scale) =>
  BigInt(v.replace('.', '')) * 10n ** BigInt(scale - (v.split('.')[1]?.length || 0));
export function compare(a, b) {
  if (decimal(a) && decimal(b)) {
    const scale = Math.max(a.split('.')[1]?.length || 0, b.split('.')[1]?.length || 0);
    const d = units(a, scale) - units(b, scale);
    return d < 0n ? -1 : d > 0n ? 1 : 0;
  }
  return String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR', { numeric: true });
}
export function sum(values) {
  const ns = values.filter((v) => v != null);
  if (!ns.length || ns.some((v) => !decimal(v))) return null;
  const scale = ns.reduce((n, x) => Math.max(n, x.split('.')[1]?.length || 0), 0);
  const n = ns.reduce((t, x) => t + units(x, scale), 0n);
  const s = String(n < 0n ? -n : n).padStart(scale + 1, '0');
  return (n < 0n ? '-' : '') + (scale ? s.slice(0, -scale) + '.' + s.slice(-scale) : s);
}
export const amount = (tag, value) => (value == null ? '—' : display(tag, value));
export const money = (v) => amount('vProd', v);
export function checkTag(row) {
  const key = row.label.split(' ')[0];
  if (key.startsWith('SUM-')) return key.slice(4);
  if (key.startsWith('COM')) return 'vProd';
  const target = {
    ICM01: 'vICMSOp',
    ICM02: 'vICMSDif',
    ICM03: 'vICMS',
    PIS01: 'vPIS',
    COF01: 'vCOFINS',
    IPI01: 'vIPI',
  };
  if (target[key]) return key === 'ICM01' && !row.label.includes('operação') ? 'vICMS' : target[key];
  if (key === 'IBS01') return 'vIBS';
  return /Diferimento/.test(row.label)
    ? 'vDif'
    : row.label.match(/\b(IBSUF|IBSMun|CBS)\b/)?.[0]?.replace(/^/, 'v');
}
// One session owns the XML and all derived views. Expand det independently
// so the first render never constructs the full explorer or product indexes.
export function indexNote(note) {
  const source = note.source;
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (!['NFe', 'nfeProc'].includes(doc.documentElement.localName))
    throw Error('Não foi possível identificar a estrutura do XML.');
  const main = [],
    descriptors = new Map();
  let seq = 0,
    current = 0;
  const items = list(note.fiscal.infNFe.det).map((raw, i) => {
    let fields, values, search;
    const item = {
      i,
      n: raw['@nItem'] ?? String(i + 1),
      prod: raw.prod || {},
      raw,
      checks: note.checks.items[i] || [],
      get fields() {
        if (!fields) {
          fields = [];
          item.expand?.(fields);
          delete item.expand;
          if (fields.some((f) => f.group === 'ICMS-ST'))
            for (const f of fields)
              if (f.group === 'ICMS' && ['CST', 'orig', 'CSOSN'].includes(f.tag)) f.stContext = true;
        }
        return fields;
      },
      get values() {
        return (values ??= new Map(item.fields.map((f) => [f.id, f])));
      },
      get search() {
        return (search ??= norm([item.n, ...item.fields.map((f) => f.value)].join(' ')));
      },
    };
    return item;
  });
  function add(node, value, out) {
    const { tag, path, id, index } = node;
    let d = descriptors.get(id);
    if (!d) {
      const meta = catalog[path.slice(0, path.lastIndexOf('/'))]?.[tag];
      d = {
        tag,
        title: label(tag, meta),
        meta,
        group: index == null ? null : group(id),
        id: id.replace(/^det\/imposto\/ICMS\/ICMS(?:SN)?(?:\d{2,3}|Part|ST)\//, 'det/imposto/ICMS/'),
      };
      descriptors.set(id, d);
    }
    const field = { ...d, value, node };
    node.field = field;
    out.push(field);
  }
  function read(el, parent, count, out) {
    const tag = el.localName;
    const path = ['infNFe', 'protNFe', 'infNFeSupl'].includes(tag)
      ? tag
      : (parent ? parent.path + '/' : '') + tag;
    const isItem = path === 'infNFe/det';
    const index = isItem ? current++ : parent?.index;
    const id = isItem ? 'det' : (parent ? parent.id + '/' : '') + tag + (count > 1 ? '[' + count + ']' : '');
    const node = {
      tag,
      index,
      path,
      id,
      parent,
      number: seq++,
      children: [],
      location: (parent?.location || '') + '/' + el.nodeName + '[' + count + ']',
    };
    parent?.children.push(node);
    if (isItem && items[index]) {
      items[index].node = node;
      items[index].expand = (fields) => {
        fill(el, node, fields);
        const ids = new Set();
        for (const f of fields) {
          if (ids.has(f.id)) f.id = f.node.id;
          ids.add(f.id);
        }
      };
    } else fill(el, node, out);
    return node;
  }
  function fill(el, node, out) {
    for (const attr of el.attributes) {
      const tag = '@' + attr.name;
      const a = {
        tag,
        index: node.index,
        path: node.path + '/' + tag,
        id: node.id + '/' + tag,
        parent: node,
        number: seq++,
        children: [],
        location: node.location + '/' + tag,
      };
      node.children.push(a);
      add(a, attr.value, out);
    }
    if (!el.firstElementChild) {
      add(node, el.textContent, out);
      return;
    }
    const counts = Object.create(null);
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) {
      const key = c.localName;
      counts[key] = (counts[key] || 0) + 1;
      read(c, node, counts[key], out);
    }
  }
  const root = read(doc.documentElement, null, 1, main);
  const byNode = new Map(items.map((it) => [it.node, it]));
  // Preserve XML order even if a user has inspected a late product first.
  function* blocks(n = root) {
    if (byNode.has(n)) {
      yield byNode.get(n).fields;
      return;
    }
    for (const c of n.children) yield* blocks(c);
    if (n.field) yield [n.field];
  }
  let flat, columns, checks;
  function materialize() {
    if (flat) return flat;
    const result = [];
    const tokens = source.matchAll(
      /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)(?:[^>"']|"[^"]*"|'[^']*')*>/g,
    );
    function next() {
      let m;
      do {
        m = tokens.next().value;
      } while (m && !m[2]);
      return m;
    }
    function link(n) {
      const m = next();
      if (!m || m[1] || m[2].split(':').at(-1) !== n.tag) throw Error('Estrutura do XML incompatível.');
      n.start = m.index;
      result.push(n);
      if (byNode.has(n)) void byNode.get(n).fields;
      for (const c of n.children) {
        if (c.tag.startsWith('@')) {
          c.start = n.start;
          result.push(c);
        } else link(c);
      }
      const end = m[0].endsWith('/>') ? m : next();
      n.end = end.index + end[0].length;
    }
    link(root);
    flat = result;
    return flat;
  }
  root.materialize = materialize;
  const counts = Object.create(null);
  for (const rows of [note.checks.document, ...note.checks.items])
    for (const r of rows) counts[r.state] = (counts[r.state] || 0) + 1;
  return {
    items,
    main,
    blocks,
    counts,
    note,
    source,
    info: note.fiscal.infNFe,
    get nodes() {
      return materialize();
    },
    get checks() {
      return (checks ??= [
        ...note.checks.document,
        ...items.flatMap((it) => it.checks.map((r) => ({ ...r, item: it }))),
      ]);
    },
    get columns() {
      if (!columns) {
        const unique = new Map();
        for (const it of items) for (const f of it.fields) if (!unique.has(f.id)) unique.set(f.id, f);
        columns = [...unique.values()];
      }
      return columns;
    },
  };
}
export function fragment(source, node) {
  if (node.start == null) {
    let root = node;
    while (root.parent) root = root.parent;
    root.materialize();
  }
  return source.slice(node.start, node.end ?? node.parent?.end);
}
export function aggregable(f) {
  return !!f.meta?.sum && f.tag.startsWith('v') && !/^v(Un|Aliq)/.test(f.tag);
}
