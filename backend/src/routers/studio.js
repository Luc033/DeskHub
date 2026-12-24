const router = require('express').Router();
router.use('/runtime',require('./automationRuntime'));
const db = require('../lib/prisma');
const validatePreset = require('../lib/descriptionShortcut');
const {
  ensure,
  idOK, maxHubResults,
  dataKinds, delayMs, limits,
  destinations,
  checkSpans,
  validate,
  validateGroup,
  validateVariables,
  catalog,
  fields,
  modes,
  operators,
  triggers,
} = require('../lib/engine.mjs');
async function library(tx, userId, inventoryRows) {
  const bounds = inventoryRows ? { take: 2001, orderBy: { id: 'asc' } } : {};
  const where = { userId };
  const saved = await tx.automationStudio.findUnique({ where });
  const hub = [];
  for (const [table, kind] of [
    ['message', 'Mensagem'],
    ['shortcut', 'Rota'],
    ['emoji', 'Emoji'],
    ['link', 'Link'],
  ]) {
    const rows = await tx[table].findMany({
      where: table === 'emoji' ? { userId, archivedAt: null } : where,
      ...bounds,
    });
    inventoryRows?.set(table, rows);
    for (const r of rows)
      hub.push({
        id: r.id,
        kind,
        command: r.command,
        title: r.title ?? r.name,
        ...(table === "message" ? {topic:r.topic} : {}),
        text: r.content ?? r.value ?? r.url,
      });
  }
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { defaultTratativaPhone: true, defaultTratativaTicket: true },
  });
  const presets = await tx.descriptionShortcut.findMany({ where, ...bounds });
  inventoryRows?.set('descriptionShortcut', presets);
  return {
    version: 1,
    vars: [],
    flows: [],
    bindings: {},
    ...saved?.configuration,
    revision: saved?.revision || 0,
    hub,
    presets,
    defaults: user,
  };
}
router.get('/', async (req, res) =>
  res.json(
    await db.$transaction((tx) => library(tx, req.userId), { isolationLevel: 'RepeatableRead' }),
  ),
);
const list = (a, n) => Array.isArray(a) && a.length <= n;
const own = (a, k) => typeof k === 'string' && Object.hasOwn(a, k);
function validateShape(d) {
  ensure(d.description == null || typeof d.description === 'string');
  ensure(d.autoUpdateVariables === undefined || typeof d.autoUpdateVariables === 'boolean');
  ensure(d.once == null || typeof d.once === 'boolean');
  ensure(['both', 'phone', 'ticket'].includes(d.type));
  ensure(Number.isInteger(d.order) && d.order >= 0 && d.order <= 999);
  ensure(d.first == null || idOK(d.first));
  for (const n of d.nodes) {
    for (const key of ['next', 'no', 'target', 'separator', 'group'])
      ensure(n[key] == null || typeof n[key] === 'string');
    for (const k of ['caseSensitive', 'skip']) ensure(n[k] == null || typeof n[k] === 'boolean');
    ensure(
      n.occurrence == null ||
        ['first', 'last'].includes(n.occurrence) ||
        Number.isInteger(n.occurrence),
    );
    if (n.kind === 'if') ensure(Array.isArray(n.rules));
    for (const rule of n.rules || []) {
      ensure(typeof rule.field === 'string');
      for (const k of ['value', 'from', 'to'])
        ensure(rule[k] == null || typeof rule[k] === 'string');
    }
  }
}
function parse(body, lib) {
  const { vars, flows, bindings, activate, disable } = body;
  ensure(!activate || flows.some((f) => f.draft.id === activate));
  ensure(!disable || flows.some((f) => f.draft.id === disable));
  ensure(!(activate && disable));
  ensure(
    body.version === 1 && body.revision === lib.revision,
    'Atualize a página antes de salvar.',
  );
  ensure(
    JSON.stringify(body).length <= 500000 && list(flows, 60),
    'Limite de 60 fluxos e 500 mil caracteres.',
  );
  validateVariables(vars);
  const ids = new Set(catalog(vars).map((v) => v.id));
  const refs = new Set(lib.hub.map((x) => x.id));
  ensure(bindings && typeof bindings === 'object' && !Array.isArray(bindings));
  for (const [key, v] of Object.entries(bindings)) {
    const h = lib.hub.find((x) => x.id === key);
    if (!h)
      ensure(
        v.text ===
          lib.defaults[
            key === 'tratativa-phone' ? 'defaultTratativaPhone' : 'defaultTratativaTicket'
          ],
        'Modelo alterado. Atualize a página.',
      );
    ensure(h || ['tratativa-phone', 'tratativa-ticket'].includes(key), 'Modelo indisponível.');
    ensure(
      typeof v.text === 'string' && (!h || h.text === v.text),
      'Conteúdo alterado. Atualize o vínculo.',
    );
    ensure(
      checkSpans(v.text, v.spans).every((s) => ids.has(s.id)),
      'Revise as variáveis vinculadas.',
    );
  }
  const seen = new Set(),
    slots = new Set();
  const configuration = {
    version: 1,
    vars,
    bindings,
    flows: flows.map(({ draft: d }) => {
      ensure(
        idOK(d.id) &&
          !seen.has(d.id) &&
          list(d.nodes, limits.nodes) &&
          typeof d.name === 'string' &&
          d.name.length <= 120 &&
          own(triggers, d.trigger),
      );
      validateShape(d);
      const old = lib.flows.find((x) => x.draft.id === d.id)?.draft;
      if (d.nodes.some((n) => n.kind === 'await')) {
        const config = (v) => ({ ...v, revision: undefined });
        d.revision =
          old?.revision && require('node:util').isDeepStrictEqual(config(old), config(d))
            ? old.revision
            : lib.revision + 1;
      } else delete d.revision;
      seen.add(d.id);
      if (d.shortcut && d.trigger === 'shortcut') {
        ensure(!slots.has(d.shortcut), 'Um atalho aceita apenas uma automação.');
        slots.add(d.shortcut);
      }
      if (d.shortcut)
        ensure(
          lib.presets.some((p) => p.id === d.shortcut),
          'Atalho indisponível.',
        );
      const edges = new Map();
      for (const n of d.nodes) {
        ensure(idOK(n.id) && !edges.has(n.id) && !['root', 'end'].includes(n.id));
        ensure(
          ['action', 'if', ...Object.keys(dataKinds)].includes(n.kind) &&
            list(n.parts || [], 40) &&
            list(n.rules || [], 20),
        );
        if(n.results!==undefined) {
          ensure(n.kind==='lookup' && list(n.results,maxHubResults));
          for(const r of n.results){
            ensure(r && idOK(r.id) && typeof r.property==='string' && typeof r.name==='string');
            ensure((r.slot==null||typeof r.slot==='string') && (r.optional==null||typeof r.optional==='boolean') && (r.fallback==null||typeof r.fallback==='string'));
          }
        }
        if (n.kind==='delay') ensure(delayMs(n)>0,'Espera inválida. Use de 1 ms a 60 s.');
        if (n.kind === 'action')
          ensure(own(modes, n.mode) && own(fields, n.field) && Array.isArray(n.parts));
        for (const r of n.rules || [])
          ensure(
            own(operators, r.op) &&
              (['type', 'time'].includes(r.field) ||
                own(fields, r.field) ||
                ids.has(r.field?.replace(/^var:/, ''))),
          );
        if (n.kind === 'switch')
          ensure(
            list(n.cases, 20) && n.cases.every((c) => typeof c.value === 'string' && idOK(c.to)),
          );
        for (const k of ['left', 'right', 'name', 'fallback', 'method', 'slot', 'ref', 'entity'])
          ensure(n[k] == null || typeof n[k] === 'string');
        for (const k of ['optional', 'byId']) ensure(n[k] == null || typeof n[k] === 'boolean');
        for (const r of n.rules || [])
          if (r.left || r.right)
            ensure(
              ['eq', 'ne', 'starts', 'ends', 'contains', 'not', 'filled', 'empty'].includes(r.op),
            );
        for (const p of [
          ...(n.parts || []),
          ...(n.rules || []).flatMap((r) => [r.left, r.right].filter(Boolean)),
        ]) {
          ensure(['text', 'variable', 'hub', 'model', 'field', 'output'].includes(p.kind));
          if (p.kind === 'output' || p.kind === 'field')
            ensure(
              typeof p.ref === 'string' &&
                (!p.port || ['value','found','item','command','registered','title','topic'].includes(p.port) || (typeof p.port==='string' && p.port.startsWith('result:') && idOK(p.port.slice(7)))),
            );
          if (p.kind === 'text') ensure(typeof p.text === 'string');
          if (p.kind === 'hub' && p.ref) ensure(refs.has(p.ref), 'Item do Hub indisponível.');
          if (p.kind === 'variable' && p.ref) ensure(ids.has(p.ref), 'Variável indisponível.');
        }
        edges.set(n.id, destinations(n));
      }
      const path = new Set(),
        done = new Set();
      function visit(id) {
        if (!edges.has(id) || done.has(id)) return;
        ensure(!path.has(id), 'Ciclo no fluxo. Revise as conexões.');
        path.add(id);
        edges.get(id).forEach(visit);
        path.delete(id);
        done.add(id);
      }
      edges.forEach((_, id) => visit(id));
      const issues = validate(d, { ...lib, flows, vars });
      let live = lib.flows.find((x) => x.draft.id === d.id)?.live || null;
      if (disable === d.id) live = null;
      if (activate === d.id) ensure(!issues.length, issues[0]?.message);
      if ((activate === d.id || live) && !issues.length) live = d;
      if (live && validate(live, { ...lib, flows, vars }).length && activate === d.id)
        ensure(false, 'Revise a automação ' + live.name);
      return { draft: d, live };
    }),
  };
  validateGroup(configuration.flows.map((x) => x.live).filter(Boolean));
  return configuration;
}
router.put('/', async (req, res) => {
  const userId = req.userId;
  try {
    const data = await db.$transaction(
      async (tx) => {
        const lib = await library(tx, userId);
        if (req.body?.newPreset) {
          const { id, ...fields } = req.body.newPreset;
          const data = validatePreset(fields);
          ensure(
            data &&
              typeof id === 'string' &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id),
            'Confira os campos do atalho.',
          );
          ensure(
            req.body.flows.some(
              ({ draft }) => draft.trigger === 'shortcut' && draft.shortcut === id,
            ),
            'Vincule o atalho à automação.',
          );
          const created = await tx.descriptionShortcut.create({ data: { id, userId, ...data } });
          lib.presets.push(created);
        }
        const configuration = parse(req.body, lib);
        ensure(
          JSON.stringify(configuration).length <= 1000000,
          'Biblioteca excede o limite de armazenamento.',
        );
        const revision = lib.revision + 1;
        if (lib.revision)
          await tx.automationStudio.update({
            where: { userId, revision: lib.revision },
            data: { configuration, revision },
          });
        else await tx.automationStudio.create({ data: { userId, configuration } });
        return { ...lib, ...configuration, revision };
      },
      { isolationLevel: 'Serializable' },
    );
    res.json(data);
  } catch (e) {
    const conflict = ['P2034', 'P2002', 'P2025'].includes(e.code);
    res.status(conflict ? 409 : 400).json({
      error: conflict
        ? e.code === 'P2002' && req.body?.newPreset
          ? 'Atalho já cadastrado. Edite a posição ou atualize a lista.'
          : 'Alteração concorrente. Recarregue.'
        : e.constructor === Error && !e.code
          ? e.message
          : 'Revise a configuração.',
    });
  }
});
module.exports = router;
module.exports.library=library;
module.exports.parse=parse;
