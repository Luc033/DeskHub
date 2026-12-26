const { randomUUID, createHash } = require('node:crypto');
const { z } = require('zod');
const { validate, ensure, idOK } = require('../lib/engine.mjs');

const text = z.string().min(1).max(100000);
const title = z.string().trim().min(1).max(200);
const command = z.string().max(100).nullable();
const url = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .refine((s) => !new URL(s).username && !new URL(s).password);
const shapes = {
  message: z.strictObject({ title, command, topic: title, content: text }),
  shortcut: z.strictObject({ title, command, content: text }),
  emoji: z.strictObject({ name: title, command, value: text.max(200) }),
  link: z.strictObject({ title, command, url }),
  quickLink: z.strictObject({ title, url, category: title, favorite: z.boolean() }),
  category: z.strictObject({ name: title }),
  descriptionShortcut: z
    .strictObject({
      name: title,
      description: text,
      type: title,
      modifier: title,
      digit: z.number(),
      active: z.boolean(),
    })
    .refine((v) => !!require('../lib/descriptionShortcut')(v)),
  model: z.strictObject({ name: z.enum(['tratativa-phone', 'tratativa-ticket']), content: text }),
  flow: z.looseObject({ name: title, nodes: z.array(z.object({}).passthrough()) }),
  variable: z.looseObject({ name: title, kind: title, label: title }),
};
const tables = Object.keys(shapes).slice(0, 7);
const models = {
  'tratativa-phone': 'defaultTratativaPhone',
  'tratativa-ticket': 'defaultTratativaTicket',
};
const digest = (x) =>
  createHash('sha256')
    .update(
      JSON.stringify(x, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(
              Object.keys(v)
                .sort()
                .map((k) => [k, v[k]]),
            )
          : v,
      ),
    )
    .digest('hex');
function safe(value, depth = 0) {
  ensure(depth < 24);
  if (typeof value === 'string')
    ensure(
      !/(?:-----BEGIN [\w ]*PRIVATE KEY-----|(?:bearer\s+|api[_-]?key\s*[:=]\s*)[a-z0-9._-]{12,}|https?:\/\/[^/\s@]+:[^/\s@]+@)/i.test(
        value,
      ) &&
        !value.includes('\0') &&
        !/<(?:script|iframe|object|embed)\b/i.test(value),
    );
  if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      ensure(
        !/^(?:__proto__|constructor|prototype|userId|ownerId|password|apiKey|accessToken|cookie)$/i.test(
          k,
        ),
      );
      safe(v, depth + 1);
    }
}
function links(item, transform) {
  const { kind, data, binding } = item;
  for (const s of binding?.spans || []) s.id = transform(s.id, 'variable');
  function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (o.ref && ['variable', 'transform', 'hub'].includes(o.kind))
      o.ref = transform(o.ref, o.kind === 'hub' ? 'hub' : 'variable');
    if (o.slot) o.slot = transform(o.slot, 'variable');
    if (typeof o.field === 'string' && o.field.startsWith('var:'))
      o.field = 'var:' + transform(o.field.slice(4), 'variable');
    if (o.shortcut) o.shortcut = transform(o.shortcut, 'descriptionShortcut');
    Object.values(o).forEach(walk);
  }
  if (['flow', 'variable'].includes(kind)) walk(data);
}
function describe(items) {
  const map = new Map(items.map((i) => [i.id, i]));
  const cats = new Map(items.filter((i) => i.kind === 'category').map((i) => [i.data.name, i.id]));
  for (const i of items) {
    const refs = new Set();
    links(i, (id, type) => {
      const target = map.get(id);
      if (target) {
        ensure(
          type === 'hub'
            ? ['message', 'link', 'shortcut', 'emoji'].includes(target.kind)
            : type === target.kind,
        );
        refs.add(id);
      } else
        ensure(
          type === 'variable' &&
            require('../lib/engine.mjs')
              .catalog([])
              .some((v) => v.id === id),
        );
      return id;
    });
    const cat = cats.get(i.data.category || i.data.topic);
    if (cat) refs.add(cat);
    if (
      i.kind === 'flow' &&
      i.data.nodes.some((n) => n.mode === 'model' || n.parts?.some((p) => p.kind === 'model'))
    )
      for (const m of items.filter((m) => m.kind === 'model')) refs.add(m.id);
    i.dependencies = [...refs];
    i.dynamic = i.kind === 'flow' && i.data.nodes.some((n) => n.kind === 'lookup');
  }
  return items;
}
async function inventory(tx, userId) {
  // Reuse the rows already fetched by Studio within this transaction.
  const source = new Map();
  const lib = await require('../routers/studio').library(tx, userId, source);
  const items = [];
  for (const kind of tables) {
    const where = { userId, ...(kind === 'emoji' ? { archivedAt: null } : {}) };
    const fields =
      kind === 'descriptionShortcut'
        ? ['name', 'description', 'type', 'modifier', 'digit', 'active']
        : Object.keys(shapes[kind].shape);
    const rows =
      source.get(kind) ??
      (await tx[kind].findMany({
        where,
        select: Object.fromEntries(['id', ...fields].map((k) => [k, true])),
        orderBy: { id: 'asc' },
        take: 2001,
      }));
    ensure(rows.length <= 2000);
    for (const row of rows) {
      const data = Object.fromEntries(fields.map((field) => [field, row[field]]));
      items.push({ kind, id: row.id, data, binding: lib.bindings[row.id] });
    }
  }
  for (const [id, k] of Object.entries(models))
    if (lib.defaults[k])
      items.push({
        kind: 'model',
        id,
        data: { name: id, content: lib.defaults[k] },
        binding: lib.bindings[id],
      });
  for (const [kind, list] of [
    ['variable', lib.vars],
    ['flow', lib.flows.map((f) => f.draft)],
  ])
    for (const { id, ...data } of list) items.push({ kind, id, data });
  return { lib, items: describe(items) };
}
function manifest(items, ids, meta) {
  const chosen = new Set(ids);
  const rows = structuredClone(items.filter((i) => chosen.has(i.id)));
  ensure(rows.length > 0 && rows.length === chosen.size && rows.length <= 500);
  const mapping = new Map(rows.map((i) => [i.id, randomUUID()]));
  for (const row of rows) {
    ensure(row.dependencies.every((d) => mapping.has(d)));
    row.id = mapping.get(row.id);
    links(row, (id) => mapping.get(id) || id);
  }
  const body = {
    schema: 1,
    deskHub: '3.11.3',
    id: randomUUID(),
    created: new Date().toISOString(),
    ...meta,
    items: describe(rows),
  };
  const result = { ...body, integrity: digest(body) };
  verify(result);
  return result;
}
function verify(input) {
  ensure(Buffer.byteLength(JSON.stringify(input)) <= 2000000);
  safe(input);
  const { integrity, ...body } = input;
  ensure(digest(body) === integrity && body.schema === 1 && ['3.10.0', '3.11.0', '3.11.1', '3.11.2', '3.11.3'].includes(body.deskHub));
  ensure(Array.isArray(body.items) && body.items.length && body.items.length <= 500);
  const rows = structuredClone(body.items);
  const ids = new Set(),
    missing = new Set();
  const builtins = new Set(
    require('../lib/engine.mjs')
      .catalog([])
      .map((v) => v.id),
  );
  const issues = { incompatible: 0, duplicates: 0, missing: 0, errors: 0 };
  for (const row of rows) {
    try {
      ensure(idOK(row.id) && Object.hasOwn(shapes, row.kind) && !Object.hasOwn(row.data, 'id'));
      row.data = shapes[row.kind].parse(row.data);
      if (row.binding)
        ensure(
          ['model', 'message', 'shortcut', 'link', 'emoji'].includes(row.kind) &&
            Array.isArray(row.binding.spans),
        );
      if (ids.has(row.id)) issues.duplicates++;
      ids.add(row.id);
    } catch {
      issues.incompatible++;
    }
  }
  if (!issues.incompatible) {
    for (const row of rows) {
      links(row, (id, type) => {
        if (!ids.has(id) && !(type === 'variable' && builtins.has(id))) missing.add(id);
        return id;
      });
    }
  }
  issues.missing = missing.size;
  if (issues.incompatible || issues.duplicates || issues.missing)
    throw Object.assign(new Error('Invalid manifest'), { issues });
  return describe(rows);
}
const norm = (v) =>
  String(v || '')
    .trim()
    .toLowerCase();
function clash(a, b) {
  const x = a.data,
    y = b.data;
  if (x.command && norm(x.command) === norm(y.command)) return true;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'descriptionShortcut') return x.modifier === y.modifier && x.digit === y.digit;
  return norm(x.title || x.name) === norm(y.title || y.name);
}
async function plan(tx, userId, input, choices = {}, apply = false, token) {
  const rows = verify(input);
  const { items, lib } = await inventory(tx, userId);
  const fingerprint = digest([input.integrity, items, lib.revision]);
  if (apply) ensure(token === fingerprint);
  const map = new Map(),
    results = [];
  for (const row of rows) {
    const matches = items.filter((i) => clash(i, row));
    const old = matches[0];
    const options = !old
      ? ['create']
      : [
          'ignore',
          ...(!['descriptionShortcut', 'model', 'category', 'variable'].includes(row.kind)
            ? ['copy']
            : []),
          ...(matches.length === 1 && row.kind === old.kind ? ['update'] : []),
        ];
    const op = choices[row.id] || options[0];
    ensure(options.includes(op));
    const id =
      row.kind === 'model'
        ? row.data.name
        : ['update', 'ignore'].includes(op)
          ? old.id
          : randomUUID();
    // Never silently bind references to a different resource kind on a command collision.
    if (op === 'ignore' && (old.kind !== row.kind || matches.length > 1))
      ensure(!rows.some((candidate) => candidate.dependencies.includes(row.id)));
    map.set(row.id, id);
    results.push({
      id: row.id,
      name: row.data.name || row.data.title,
      kind: row.kind,
      dependencies: row.dependencies.length,
      existing: old?.data.name || old?.data.title,
      op,
      options,
      dynamic: row.dynamic,
    });
    if (op === 'copy') {
      const key = row.data.title ? 'title' : 'name';
      row.data[key] = row.data[key].slice(0, 60) + ' (cópia ' + id.slice(0, 6) + ')';
      if (row.data.command) row.data.command = null;
    }
    if (op !== 'ignore') {
      ensure(!items.some((i) => i.id !== id && clash(i, row)));
      items.push({ ...row, id });
    }
  }
  const changes = rows.filter((r, i) => results[i].op !== 'ignore');
  const updated = new Set();
  let studioChanged = false;
  for (const row of changes) {
    const id = map.get(row.id);
    ensure(!updated.has(id));
    updated.add(id);
    links(row, (x) => map.get(x) || x);
    const { kind, data, binding } = row;
    if (kind === 'flow' || kind === 'variable' || binding || lib.bindings[id]) studioChanged = true;
    if (kind === 'flow') {
      lib.flows = lib.flows.filter((f) => f.draft.id !== id);
      lib.flows.push({ draft: { ...data, id }, live: null });
    } else if (kind === 'variable')
      lib.vars = [...lib.vars.filter((v) => v.id !== id), { ...data, id }];
    else {
      if (kind === 'model') lib.defaults[models[data.name]] = data.content;
      else if (kind === 'descriptionShortcut')
        lib.presets = [...lib.presets.filter((v) => v.id !== id), { ...data, id }];
      else if (['message', 'shortcut', 'link', 'emoji'].includes(kind))
        lib.hub = [
          ...lib.hub.filter((v) => v.id !== id),
          {
            id,
            text: data.content ?? data.value ?? data.url,
            title: data.title ?? data.name,
            command: data.command,
            kind: { message: 'Mensagem', shortcut: 'Rota', link: 'Link', emoji: 'Emoji' }[kind],
          },
        ];
      delete lib.bindings[id];
      if (binding) lib.bindings[id] = binding;
    }
  }
  const saved = structuredClone(lib.flows);
  const config = require('../routers/studio').parse(
    {
      version: 1,
      revision: lib.revision,
      vars: lib.vars,
      flows: lib.flows,
      bindings: lib.bindings,
    },
    lib,
  );
  for (const [i, f] of config.flows.entries()) {
    if (updated.has(f.draft.id)) ensure(!validate(f.draft, lib).length);
    else {
      f.live = saved[i].live;
      if (f.live) ensure(!validate(f.live, lib).length);
    }
  }
  ensure(JSON.stringify(config).length <= 1000000);
  if (apply && changes.length) {
    for (const { id: key, kind, data } of changes) {
      const id = map.get(key);
      if (kind === 'model')
        await tx.user.update({
          where: { id: userId },
          data: { [models[data.name]]: data.content },
        });
      else if (tables.includes(kind)) {
        if (results.find((r) => r.id === key).op === 'update')
          await tx[kind].update({ where: { id, userId }, data });
        else await tx[kind].create({ data: { ...data, id, userId } });
      }
    }
    if (studioChanged)
      await tx.automationStudio.upsert({
        where: { userId },
        create: { userId, configuration: config, revision: 1 },
        update: { configuration: config, revision: { increment: 1 } },
      });
  }
  return { results, token: fingerprint, version: input.version };
}
module.exports = { manifest, verify, inventory, plan, digest, tables };
