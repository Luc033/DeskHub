const router = require('express').Router();
const { z } = require('zod');
const db = require('../lib/prisma');
const { requireAdmin } = require('../middlewares/auth');
const { settings, diagnostic, acquire } = require('../services/bible/acquisition');
const { preferences, counts, next, confirm } = require('../services/bible/selection');
const { translations, books, configSchema } = require('../services/bible/providers');

const where = { id: 1 };
const preference = z.strictObject({
  enabled: z.boolean(),
  kind: z.enum(['system', 'bible']),
  abbreviated: z.boolean(),
  minutes: z.literal([1, 3, 5, 10, 15, 30, 60]),
  days: z.literal([1, 7, 14, 30, 60, 90]),
  revision: z.int().nonnegative(),
});
const saveSchema = z
  .strictObject({
    preferences: preference.optional(),
    config: configSchema.optional(),
    revision: z.int().nonnegative().optional(),
  })
  .refine(
    (data) => !!(data.preferences || data.config) && (!data.config || data.revision !== undefined),
  );
const current = (userId) => db.consolePreference.findUnique({ where: { userId } });
router.get('/preferences', async (req, res) => res.json(preferences(await current(req.userId))));

async function summary(req) {
  const [p, row] = await Promise.all([
    current(req.userId),
    db.bibleControl.findUniqueOrThrow({ where }),
  ]);
  const config = settings(row);
  return {
    preferences: preferences(p),
    counts: await counts(req.userId, config),
    translation: translations[config.translation],
    ...(req.userRole === 'admin'
      ? { config, books, revision: row.revision, diagnostic: diagnostic(row) }
      : {}),
  };
}
router.get('/', async (req, res) => res.json(await summary(req)));
router.put('/', async (req, res) => {
  const input = saveSchema.safeParse(req.body);
  if (!input.success) return res.sendStatus(400);
  const { preferences: p, config, revision } = input.data;
  if (config && req.userRole !== 'admin') return res.sendStatus(403);
  const { userId } = req;
  const conflict = new Error('Conflito');
  try {
    await db.$transaction(async (tx) => {
      if (p) {
        const { revision: version, ...values } = p;
        await tx.consolePreference.upsert({ where: { userId }, create: { userId }, update: {} });
        const changed = await tx.consolePreference.updateMany({
          where: { userId, revision: version },
          data: {
            ...values,
            revision: { increment: 1 },
            ...(!values.enabled || values.kind !== 'bible'
              ? { until: null, token: null, currentId: null }
              : {}),
          },
        });
        if (!changed.count) throw conflict;
      }
      if (config) {
        const previous = settings(await tx.bibleControl.findUniqueOrThrow({ where }));
        const changed = await tx.bibleControl.updateMany({
          where: { ...where, revision, OR: [{ lease: null }, { leaseUntil: { lt: new Date() } }] },
          data: { config, revision: { increment: 1 } },
        });
        if (!changed.count) throw conflict;
        if (previous.scope !== config.scope || previous.translation !== config.translation) {
          await tx.consolePreference.updateMany({
            where: { currentId: null, until: { not: null } },
            data: { until: null },
          });
        }
      }
    });
  } catch (error) {
    if (error === conflict || error.code === 'P2002') return res.sendStatus(409);
    throw error;
  }
  res.json(await summary(req));
});
router.post('/next', async (req, res) => res.json(await next(req.userId)));
router.post('/shown', async (req, res) => {
  if (!z.uuid().safeParse(req.body?.token).success) return res.sendStatus(400);
  res.json({ recorded: await confirm(req.userId, req.body.token) });
});

router.post('/acquire', requireAdmin, async (req, res) => {
  const result = await acquire(true);
  if (result === 'added')
    await db.consolePreference.updateMany({
      where: { currentId: null, until: { not: null } },
      data: { until: null },
    });
  res.json({ result, summary: await summary(req) });
});

const query = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(25),
  book: z.enum(['all', ...Object.keys(books)]).default('all'),
  translation: z.enum(['all', ...Object.keys(translations)]).default('all'),
  q: z.string().trim().max(100).default(''),
});
router.get('/collection', async (req, res) => {
  const parsed = query.safeParse(req.query);
  if (!parsed.success) return res.sendStatus(400);
  const { page, size, book, translation, q } = parsed.data;
  const filter = {};
  if (book !== 'all') filter.bookId = book;
  if (translation !== 'all') filter.translationId = translation;
  if (q) {
    const match = q.match(/^(.*?)\s*(\d{1,3})\s*[:.,]\s*(\d{1,3})$/);
    const contains = (s) => ({ contains: s.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' });
    if (match)
      Object.assign(filter, {
        bookName: contains(match[1].trim()),
        chapter: +match[2],
        verse: +match[3],
      });
    else filter.OR = [{ bookName: contains(q) }, { text: contains(q) }];
  }
  const [total, items] = await db.$transaction([
    db.bibleVerse.count({ where: filter }),
    db.bibleVerse.findMany({
      where: filter,
      orderBy: { id: 'desc' },
      skip: (page - 1) * size,
      take: size,
      include: {
        translation: true,
        history: {
          where: { userId: req.userId },
          select: { firstAt: true, lastAt: true, count: true },
        },
      },
    }),
  ]);
  res.json({ total, items, books });
});
router.put('/collection/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id),
    enabled = req.body?.enabled;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof enabled !== 'boolean')
    return res.sendStatus(400);
  const changed = await db.bibleVerse.updateMany({ where: { id }, data: { enabled } });
  if (!changed.count) return res.sendStatus(404);
  res.json(await summary(req));
});
module.exports = router;
