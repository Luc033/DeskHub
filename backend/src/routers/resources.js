const router = require('express').Router();
const { Worker } = require('node:worker_threads');
const { z } = require('zod');
const db = require('../lib/prisma');
const { manifest, plan, inventory, verify } = require('../resources/transfer');
const { ensure } = require('../lib/engine.mjs');
const meta = z.object({
  name: z.string().trim().min(1).max(90),
  description: z.string().max(600).default(''),
  version: z.string().regex(/^\d+(\.\d+){0,2}$/),
});
const visible = (ownerId) => ({
  OR: [
    { ownerId },
    {
      publication: true,
      available: true,
      OR: [{ audience: { isEmpty: true } }, { audience: { has: ownerId } }],
    },
  ],
});
const active = new Set();
function action(fn) {
  return async (req, res) => {
    const user = req.userId;
    if (req.method === 'GET') {
      try {
        return res.json(await fn(req, res, user));
      } catch {
        return res.sendStatus(400);
      }
    }
    if (active.size >= 4 || active.has(user)) return res.sendStatus(429);
    active.add(user);
    try {
      res.json(await fn(req, res, user));
    } catch (e) {
      res.sendStatus(['P2034', 'P2025', 'P2002'].includes(e.code) ? 409 : 400);
    } finally {
      active.delete(user);
    }
  };
}
function processFile(workerData, res) {
  const worker = new Worker(require.resolve('../resources/worker'), {
    workerData,
    resourceLimits: { maxOldGenerationSizeMb: 128, stackSizeMb: 4 },
  });
  return new Promise((resolve, reject) => {
    const close = () => {
      worker.terminate();
      reject(new Error('cancel'));
    };
    const timeout = setTimeout(close, 15000);
    res.once('close', close);
    worker.once('message', (m) =>
      m.error ? reject(Object.assign(new Error('invalid'), { issues: m.issues })) : resolve(m.data),
    );
    worker.once('error', reject);
    worker.once('exit', () => {
      clearTimeout(timeout);
      res.off('close', close);
      reject(new Error('exit'));
    });
  });
}
const transaction = (fn) => db.$transaction(fn, { isolationLevel: 'Serializable', timeout: 10000 });
async function content(tx, user, b) {
  if (b.packageId) {
    const row = await tx.resourcePackage.findFirstOrThrow({
      where: { id: z.uuid().parse(b.packageId), ...visible(user) },
    });
    return row.manifest;
  }
  const ids = z.array(z.string()).min(1).max(500).parse(b.ids);
  const { items } = await inventory(tx, user);
  return manifest(items, ids, meta.parse(b));
}
router.get(
  '/inventory',
  action(async (req, res, user) => {
    const { items } = await transaction((tx) => inventory(tx, user));
    return items.map(({ id, kind, data, dependencies, dynamic, binding }) => ({
      id,
      kind,
      name: data.title || data.name,
      command: data.command,
      category: data.topic || data.category,
      dependencies,
      dynamic,
      bound: !!binding,
    }));
  }),
);
router.get(
  '/users',
  action(async (req, res, user) => {
    ensure(req.userRole === 'admin');
    return db.user.findMany({
      where: { id: { not: user } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
  }),
);
router.get(
  '/catalog',
  action(async (req, res, user) => {
    const list = await db.resourcePackage.findMany({
      where: { ...visible(user), AND: [{OR:[{publication:true},{NOT:{kinds:{has:'nfeAnalysis'}}}]}] },
      select: {
        id: true,
        name: true,
        description: true,
        version: true,
        updatedAt: true,
        ownerId: true,
        owner: { select: { name: true } },
        available: true,
        publication: true,
        kinds: true,
        categories: true,
        itemCount: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    });
    return list.map(({ ownerId, owner, ...r }) => ({
      ...r,
      mine: ownerId === user,
      author: owner.name,
    }));
  }),
);
router.post(
  '/details',
  action(async (req, res, user) => {
    const r = await db.resourcePackage.findFirstOrThrow({
      where: { id: z.uuid().parse(req.body.packageId), ...visible(user) },
    });
    return {
      name: r.name,
      description: r.description,
      version: r.version,
      items: r.kinds.includes('nfeAnalysis') ? [{kind:'nfeAnalysis',name:r.name,dependencies:0}] : verify(r.manifest).map((i) => ({
        name: i.data.title || i.data.name,
        kind: i.kind,
        dynamic: i.dynamic,
        dependencies: i.dependencies.length,
      })),
      audience: r.ownerId === user ? r.audience : [],
    };
  }),
);
for (const route of ['save', 'publish'])
  router.post(
    '/' + route,
    action(async (req, res, user) =>
      transaction(async (tx) => {
        const b = req.body,
          publication = route === 'publish';
        ensure(!publication || req.userRole === 'admin');
        const details = meta.parse(b);
        const audience = publication ? z.array(z.string()).max(500).parse(b.audience) : [];
        if (publication && b.restrict === true) ensure(audience.length > 0);
        if (audience.length)
          ensure((await tx.user.count({ where: { id: { in: audience } } })) === audience.length);
        const m = await content(tx, user, b);
        const { digest } = require('../resources/transfer');
        const { integrity, ...rest } = m;
        const body = { ...rest, ...details };
        const snapshot = { ...body, integrity: digest(body) };
        verify(snapshot);
        const data = {
          ...details,
          audience,
          publication,
          manifest: snapshot,
          itemCount: body.items.length,
          kinds: [...new Set(body.items.map((i) => i.kind))],
          categories: [
            ...new Set(body.items.flatMap((i) => [i.data.category, i.data.topic]).filter(Boolean)),
          ],
        };
        if (b.editId) {
          const id = z.uuid().parse(b.editId);
          await tx.resourcePackage.update({
            where: {
              id,
              ownerId: user,
              publication,
              updatedAt: z.iso.datetime().parse(b.updatedAt),
            },
            data,
          });
        } else await tx.resourcePackage.create({ data: { ...data, ownerId: user } });
        return { ok: true };
      }),
    ),
  );
router.post('/copyFiscal', action(async (req,res,user) => {
  const from = await db.resourcePackage.findFirstOrThrow({
    where:{...visible(user), id:z.uuid().parse(req.body.packageId),publication:true,available:true,kinds:{has:'nfeAnalysis'}}
  });
  const {name,description,version,kinds,categories,itemCount,manifest}=from;
  await db.resourcePackage.create({data:{name,description,version,kinds,categories,itemCount,manifest,ownerId:user,audience:[]}});
  return {ok:true};
}));
router.post(
  '/withdraw',
  action(async (req, res, user) => {
    const id = z.uuid().parse(req.body.id);
    if (req.body.publication)
      await db.resourcePackage.update({
        where: { id, publication: true, ...(req.userRole === 'admin' ? {} : { ownerId: user }) },
        data: { available: false },
      });
    else await db.resourcePackage.delete({ where: { id, ownerId: user, publication: false } });
    return { ok: true };
  }),
);
router.post(
  '/export',
  action(async (req, res, user) => {
    const contentData = await transaction((tx) => content(tx, user, req.body));
    return {
      extension:
        req.body.options?.separate && ['pdf', 'md', 'docx', 'txt', 'html'].includes(req.body.format)
          ? 'zip'
          : req.body.format,
      file: await processFile(
        { content: contentData, format: req.body.format, options: req.body.options },
        res,
      ),
    };
  }),
);
for (const route of ['preview', 'apply'])
  router.post(
    '/' + route,
    action(async (req, res, user) => {
      const b = req.body;
      let input;
      try {
        input = b.packageId
          ? null
          : await processFile(
              { file: z.string().min(1).max(3800000).parse(b.file), format: b.format },
              res,
            );
      } catch (error) {
        if (route !== 'preview') throw error;
        const issues = error.issues;
        return {
          blocked: true,
          results: [],
          issues: issues && Number.isInteger(issues.missing) ? issues : { errors: 1 },
        };
      }
      const choices = z
        .record(z.string(), z.enum(['create', 'copy', 'update', 'ignore']))
        .parse(b.choices || {});
      if (route === 'apply')
        ensure(
          b.confirm === true &&
            (!Object.values(choices).includes('update') || b.confirmUpdates === true),
        );
      return transaction(async (tx) => {
        const m = input || (await content(tx, user, b));
        return plan(tx, user, m, choices, route === 'apply', b.token);
      });
    }),
  );
module.exports = router;
