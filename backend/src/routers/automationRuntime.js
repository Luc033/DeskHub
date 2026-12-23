// One API process owns admission. Never hold a connection while the browser is working.
const router = require('express').Router();
const { randomUUID } = require('node:crypto');
const { Prisma } = require('@prisma/client');
const db = require('../lib/prisma');
const { limits: L, delayMs } = require('../lib/engine.mjs');
const leases = new Map();
const history = [];
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const pool =
  Number(
    new URL(process.env.DATABASE_URL || 'postgresql://localhost').searchParams.get(
      'connection_limit',
    ),
  ) || 2 * require('node:os').cpus().length + 1;
const capacity = Math.min(L.reads, Math.max(0, pool - 1));
let busy = 0,
  peak = 0;
function reject(code, error, status = 409) {
  throw Object.assign(new Error(error), { issue: { code, error }, status });
}
function close(run, state) {
  run.closed = state;
  if (run.busy || leases.get(run.key) !== run) return;
  leases.delete(run.key);
  clearTimeout(run.timer);
  history.push({
    user: run.user,
    state,
    ms: Math.round(performance.now() - run.start),
    queries: run.queries,
    sqlMs: Math.round(run.sqlMs),
  });
  if (history.length > L.samples) history.shift();
}
function check(run) {
  if (run.closed || performance.now() >= run.deadline || run.sqlMs >= L.active)
    reject('timeout', 'Execução encerrada ou expirada.');
}
async function read(run, work) {
  if (busy >= capacity || run.busy) counters.saturation++;
  if (busy >= capacity || run.busy)
    reject('limit', 'Limite de leituras simultâneas. Tente novamente.', 429);
  peak = Math.max(peak, ++busy);
  run.busy = true;
  const start = performance.now();
  try {
    check(run);
    const ms = Math.min(L.hub, Math.floor(run.deadline - start), Math.floor(L.active - run.sqlMs));
    if (ms < 2) reject('timeout', 'Tempo esgotado.');
    const result = await db.$transaction(
      async (tx) => {
        const query = async (fn) => {
          check(run);
          if (run.queries >= L.queries - 1) reject('limit', 'Limite de consultas atingido.');
          run.queries++;
          return fn(tx);
        };
        await query(
          (t) =>
            t.$queryRaw`SELECT set_config('lock_timeout',${L.lock + 'ms'},true), set_config('statement_timeout',${Math.min(ms, L.statement) + 'ms'},true)`,
        );
        return work(query);
      },
      { maxWait: Math.min(ms, L.acquisition), timeout: ms, isolationLevel: 'RepeatableRead' },
    );
    check(run);
    if (performance.now() - start > ms) reject('timeout', 'Consulta excedeu o prazo.');
    return result;
  } finally {
    run.sqlMs += performance.now() - start;
    busy--;
    run.busy = false;
    if (run.closed) close(run, run.closed);
  }
}
const kinds = [
  ['Message', 'Mensagem', 'content'],
  ['Shortcut', 'Rota', 'content'],
  ['Emoji', 'Emoji', 'value'],
  ['Link', 'Link', 'url'],
];
async function hub(query, user, refs, kind, command) {
  if (!kind && !refs.length) return [];
  const selects = kinds
    .filter(([, k]) => !kind || k === kind)
    .map(([table, k, column]) => {
      const filter = kind
        ? Prisma.sql`lower(regexp_replace(normalize(btrim(command), NFD), '[\u0300-\u036f]', '', 'g'))=${command}`
        : Prisma.sql`id IN (${Prisma.join(refs)})`;
      return Prisma.sql`SELECT id, ${k}::text AS kind, command, ${Prisma.raw(column)} AS text,
       ${table === "Emoji" ? Prisma.sql`name` : Prisma.sql`title`} AS title,
       ${table === "Message" ? Prisma.sql`topic` : Prisma.sql`NULL::text`} AS topic
       FROM ${Prisma.raw('"' + table + '"')} WHERE "userId"=${user}
       ${table === 'Emoji' ? Prisma.sql`AND "archivedAt" IS NULL` : Prisma.empty} AND ${filter}`;
    });
  if (!selects.length) reject('invalid', 'Catálogo inválido.', 400);
  const rows = await query(
    (tx) => tx.$queryRaw`
    WITH items AS (SELECT * FROM (${Prisma.join(selects, ' UNION ALL ')}) h LIMIT ${kind ? 2 : refs.length + 1}),
    sized AS (SELECT *,sum(octet_length(text)+octet_length(title)+coalesce(octet_length(topic),0)+coalesce(octet_length(command),0)) OVER () AS bytes FROM items)
    SELECT id,kind,CASE WHEN bytes<=${L.bytes} THEN title END AS title,
      CASE WHEN bytes<=${L.bytes} THEN topic END AS topic,CASE WHEN bytes<=${L.bytes} THEN command END AS command,
      CASE WHEN bytes<=${L.bytes} THEN text END AS text FROM sized`,
  );
  if (rows.some((r) => r.text == null)) reject('limit', 'Resultado do Hub muito grande.');
  return rows;
}
async function revision(query, run) {
  const [row] = await query(
    (tx) =>
      tx.$queryRaw`SELECT xmin::text AS rev,status,type,"userId" FROM "Attendance" WHERE id=${run.id}`,
  );
  if (
    (row && (row.userId !== run.user || row.status !== 'in_progress' || row.type !== run.type)) ||
    (!row && !run.draft)
  )
    reject('stale', 'Atendimento indisponível.');
  return row?.rev ?? null;
}
async function library(query, run, b) {
  const where = { userId: run.user };
  const saved = await query((tx) => tx.automationStudio.findUnique({ where }));
  const { vars = [], bindings = {}, flows = [] } = saved?.configuration || {};
  const live = flows
    .filter((x) => x.live && ['both', run.type].includes(x.live.type))
    .map(({ live }) => ({ live, draft: { id: live.id } }));
  const defaults = await query((tx) =>
    tx.user.findUnique({
      where: { id: run.user },
      select: { defaultTratativaPhone: true, defaultTratativaTicket: true },
    }),
  );
  const presets = await query((tx) =>
    tx.descriptionShortcut.findMany({
      where,
      take: 60,
      select: { id: true, type: true, active: true, description: true },
    }),
  );
  const refs = new Set();
  let allowedWait = 0;
  for (const entry of live) {
    const f = entry.live;
    if (
      f.id !== b.owner &&
      (f.trigger !== b.trigger ||
        (f.trigger === 'manual' && f.id !== b.key) ||
        (f.trigger === 'shortcut' && f.shortcut !== b.key) ||
        (f.trigger === 'confirm' && f.field !== b.key))
    ) {
      // Menus need only metadata for other triggers.
      const { id, name, description, trigger, shortcut, type, field } = f;
      entry.live = { id, name, description, trigger, shortcut, type, field };
      continue;
    }
    for (const n of f.nodes) {
      if (n.kind === 'delay') allowedWait += delayMs(n);
      if (n.kind === 'lookup' && n.byId) refs.add(n.ref);
      for (const p of [...(n.parts || []), ...(n.rules || []).flatMap((r) => [r.left, r.right])])
        if (p?.kind === 'hub') refs.add(p.ref);
    }
  }
  if (refs.size > L.steps) reject('limit', 'Excesso de referências ao Hub.');
  run.studio = saved?.revision || 0;
  if (run.timer && !run.closed) {
    // The browser checks the traversed path. Never extend the server lease using a client duration.
    run.deadline = run.start + Math.min(L.total, L.active + allowedWait);
    clearTimeout(run.timer);
    run.timer = setTimeout(
      () => close(run, 'timeout'),
      Math.max(1, run.deadline - performance.now()),
    );
    run.timer.unref();
  }
  return {
    version: 1,
    revision: run.studio,
    vars,
    bindings,
    flows: live,
    presets,
    defaults,
    hub: await hub(query, run.user, [...refs]),
  };
}

// Single backend process. Sliding windows store timestamps only, never form data.
let enabled = true;
let generation = randomUUID();
const counters = { frequency: 0, saturation: 0, suspended: 0 };
const windows = new Map();
const events = new Map();
const period = 10000;
function admit(user, key, b, action) {
  const now = performance.now();
  const interactive = ['manual', 'shortcut'].includes(b.trigger);
  const groups = [
    ['global', 240], [user, 80], [key, 32],
    [key + ':' + b.trigger, interactive ? 24 : 16],
  ];
  for (const [k, list] of windows) if (now - list.at(-1) >= period) windows.delete(k);
  for (const [id, time] of events) if (now - time >= L.total) events.delete(id);
  const buckets = groups.map(([k, limit]) => [
    k, limit, (windows.get(k) || []).filter(t => now - t < period),
  ]);
  if (buckets.some(([,limit,list]) => list.length >= limit)) {
    counters.frequency++;
    reject('frequency', 'Muitos disparos. Aguarde alguns segundos.', 429);
  }
  for (const [k,,list] of buckets) windows.set(k, [...list, now]);
  if (action === 'start') {
    const id = user + ':' + b.eventId;
    if (events.has(id)) reject('duplicate', 'Evento já recebido.', 409);
    events.set(id, now);
  }
}

router.put('/control', require('../middlewares/auth').requireAdmin, (req, res) => {
  if (typeof req.body?.enabled !== 'boolean') return res.sendStatus(400);
  if (req.body.generation !== generation) return res.status(409).json({error:'Atualize o diagnóstico.'});
  if (enabled !== req.body.enabled) {
    enabled = req.body.enabled;
    generation = randomUUID();
    if (!enabled) {
      counters.suspended++;
      for (const run of leases.values()) close(run, 'cancelled');
    }
  }
  res.json({ enabled, generation });
});

router.get('/metrics', (req, res) => {
  const rows = history.filter((x) => x.user === req.userId);
  res.json({
    rows: rows.map(({ state, ms, queries, sqlMs }) => ({ state, ms, queries, sqlMs })),
    running: [...leases.values()].filter((r) => r.user === req.userId).length,
    enabled, generation, counters,
    peak,
    capacity,
    busy,
  });
});
router.post('/:action', async (req, res) => {
  const { action } = req.params,
    b = req.body || {},
    user = req.userId,
    session = req.sessionId;
  let key;
  let run;
  try {
    if (req.get('X-DeskHub-Runtime') !== '2')
      reject('contract','Atualize o navegador para usar as automações.',409);
    if (Buffer.byteLength(JSON.stringify(b)) > 8192) reject('invalid','Evento excessivo.',413);
    if (!enabled && !['load','release'].includes(action))
      reject('paused','Motor de automações suspenso pelo administrador.',409);
    if (typeof b.id !== 'string' || !uuid.test(b.id))
      reject('invalid', 'Identificador inválido.', 400);
    key = user + ':' + b.id;
    if (action === 'start' || action === 'load') {
      if (res.destroyed) return;
      if (!['phone', 'ticket'].includes(b.type) || typeof b.key !== 'string' || b.key.length > 100)
        reject('invalid', 'Evento inválido.', 400);
      if (
        action === 'start' &&
        (leases.has(key) || [...leases.values()].filter((x) => x.user === user).length >= L.perUser)
      )
        reject(
          'limit',
          'Já existe uma execução neste atendimento ou o limite de três foi atingido.',
          429,
        );
      if ((action === 'load') !== (b.trigger === 'load'))
        reject('invalid','Tipo de operação incompatível.',400);
      if (typeof b.eventId !== 'string' || !uuid.test(b.eventId) ||
          !['manual','shortcut','create','lookup','confirm','load'].includes(b.trigger))
        reject('invalid','Evento inválido.',400);
      admit(user, key, b, action);
      const start = performance.now();
      run = {
        key,
        id: b.id,
        user,
        session,
        editorId: typeof b.editorId === 'string' && uuid.test(b.editorId) ? b.editorId : null,
        type: b.type,
        draft: b.draft === true,
        token: randomUUID(),
        start,
        deadline: start + L.total,
        queries: 0,
        sqlMs: 0,
        bytes: 0,
      };
      if (action === 'start') {
        leases.set(key, run);
        run.timer = setTimeout(() => close(run, 'timeout'), L.total);
        run.timer.unref();
      }
    } else {
      const entry = leases.get(key);
      if (!entry || entry.token !== b.token || entry.session !== session)
        reject('stale', 'Execução inválida ou substituída.');
      run = entry;
      if (run.applied && action !== 'release') reject('duplicate','Resultado já autorizado.',409);
      if (action === 'release') {
        run.queries++;
        close(
          run,
          ['completed', 'cancelled', 'limit', 'timeout'].includes(b.state) ? b.state : 'failed',
        );
        return res.json({ released: true });
      }
      if (run.busy) reject('limit', 'Operação em andamento.', 429);
    }
    res.on('close', () => {
      if (!res.writableFinished) close(run, 'cancelled');
    });
    // Count the authenticated session read and reserve the final release.
    if (run.queries >= L.queries - 1) reject('limit', 'Limite de consultas atingido.');
    run.queries++;
    const result = await read(run, async (query) => {
      if (action === 'start' || action === 'load') {
        if (action === 'start') {
          const observed = await revision(query, run);
          run.rev = run.ownRevision ?? observed;
          if (b.revision && observed !== b.revision && observed !== run.ownRevision)
            reject('stale', 'Atendimento atualizado. Revise a edição.');
        }
        const lib = await library(query, run, b);
        return { lib, token: action === 'start' ? run.token : undefined };
      }
      if (
        action === 'lookup' &&
        typeof b.command === 'string' &&
        b.command.length <= 512 &&
        typeof b.kind === 'string'
      )
        return { hub: await hub(query, user, [], b.kind, b.command) };
      if (action === 'verify') {
        // RepeatableRead can still observe the pre-save row while this editor commits.
        const before = run.rev;
        const current = await revision(query, run);
        const saved = await query((tx) =>
          tx.automationStudio.findUnique({ where: { userId: user }, select: { revision: true } }),
        );
        if ((current !== run.rev && current !== before) || (saved?.revision || 0) !== run.studio)
          reject('stale', 'Atendimento ou automação alterado. Revise antes de executar.');
        return { valid: true };
      }
      reject('invalid', 'Operação inválida.', 400);
    });
    run.bytes += Buffer.byteLength(JSON.stringify(result));
    if (run.bytes > L.bytes) reject('limit', 'Limite de dados atingido.');
    check(run);
    if (action === 'verify' && b.commit === true) run.applied = true;
    if (!res.destroyed) res.json({ ...result, protocol: 2 });
    else close(run, 'cancelled');
  } catch (e) {
    if (run && !run.busy) close(run, e.issue?.code || 'failed');
    if (!res.destroyed)
      res
        .status(e.status || 503)
        .json(e.issue || { code: 'timeout', error: 'Consulta interrompida ou indisponível.' });
  }
});
// An autosave from the same editor can advance the observed revision during an intentional pause.
router.ownSave = (req, id, rev) => {
  const run = leases.get(req.userId + ':' + id);
  if (
    run &&
    run.session === req.sessionId &&
    run.editorId &&
    run.editorId === req.get('X-DeskHub-Editor') &&
    !run.closed
  )
    run.rev = run.ownRevision = rev;
};
module.exports = router;
